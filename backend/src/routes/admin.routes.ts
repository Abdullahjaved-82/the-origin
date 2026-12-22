import { Router, raw, type Request, type Response } from "express";
import {adminWebsite} from "./website.routes.js";
import { formats, MAX_BYTES, uploadImage } from "../lib/imageUploads.js";
import { adminGallery } from "../lib/gallery.js";
import { z } from "zod";
import { requireAdmin } from "../middleware/admin.js";
import { orderAdminRouter } from "./orders.routes.js";
import { AppError, asyncHandler } from "../middleware/error.js";
import { invalidateProductCache } from "../lib/cache.js";
import {
  CATEGORY_SLUGS,
  PUBLICATION_STATUSES,
  productCreateSchema,
  productEditSchema,
  productIdSchema,
  publicationSchema,
  stockAdjustmentSchema,
} from "../lib/productInput.js";
import {
  adjustStock,
  adminActorId,
  assertDatabaseConfigured,
  createProduct,
  getProductById,
  listCategories,
  listInventory,
  listMovements,
  listProducts,
  setPublicationStatus,
  updateProduct,
} from "../lib/productsAdmin.js";

/**
 * Admin product and inventory API.
 *
 * Every route is behind requireAdmin, which verifies the bearer token against
 * Supabase Auth and compares the result with ADMIN_USER_ID. The browser never
 * holds the database credential: the Next.js server calls these routes
 * server-to-server, and the writes run on the least-privilege `origin_api`
 * connection created by 003_backend_access.sql.
 */
export const adminRouter: Router = Router();

adminRouter.use(requireAdmin);
adminRouter.use(orderAdminRouter);
adminRouter.use("/website",adminWebsite);

const readImage = raw({ type: () => true, limit: MAX_BYTES, inflate: false });
adminRouter.post(["/images","/website/images"], (req, res, next) => {
  if (!formats.has(req.get("content-type") ?? "")) {
    return next(new AppError(415, "IMAGE_TYPE", "Choose a JPEG, PNG or WebP image."));
  }
  readImage(req, res, (error?: { status?: number }) => {
    if (error?.status === 413) return next(new AppError(413, "IMAGE_SIZE", "Images must be 4 MiB or smaller."));
    if (error || !Buffer.isBuffer(req.body) || !req.body.length) return next(AppError.badRequest("Invalid image."));
    next();
  });
}, asyncHandler(async (req, res) => {
  assertDatabaseConfigured();
  const image = await uploadImage(req.body, req.get("content-type")!, req.path.toLowerCase().startsWith("/website/"));
  res.status(201).json({ data: image });
}));

/** Only the verified email is exposed to the caller; the id stays server-side. */
adminRouter.get("/me", (_req, res) => {
  const admin = res.locals.admin as { email: string | null };
  res.json({ data: { email: admin.email } });
});

/** Parse a body against a schema, converting failures into a 400 with field paths. */
function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    throw AppError.badRequest(
      "Some fields are invalid.",
      result.error.issues.map((issue) => ({
        field: issue.path.join(".") || "(root)",
        message: issue.message,
      }))
    );
  }
  return result.data;
}

/** Parse a UUID path parameter. */
function parseId(req: Request): string {
  const result = productIdSchema.safeParse(req.params.id);
  if (!result.success) throw AppError.badRequest("Invalid product id.");
  return result.data;
}

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

const listProductsSchema = paginationSchema.extend({
  category: z.enum(CATEGORY_SLUGS).optional(),
  publicationStatus: z.enum(PUBLICATION_STATUSES).optional(),
  search: z.string().trim().max(200).optional(),
});

/**
 * GET /api/admin/categories
 *
 * The four seeded categories, for the create/edit form's dropdown.
 */
adminRouter.get(
  "/categories",
  asyncHandler(async (_req: Request, res: Response) => {
    assertDatabaseConfigured();
    res.json({ data: await listCategories() });
  })
);

/**
 * GET /api/admin/products
 *
 * Every product, including drafts, archived rows and uncounted stock.
 * Supports category, publicationStatus, search and pagination.
 */
adminRouter.get(
  "/products",
  asyncHandler(async (req: Request, res: Response) => {
    assertDatabaseConfigured();
    const query = listProductsSchema.safeParse(req.query);
    if (!query.success) {
      throw AppError.badRequest(
        "Invalid query.",
        query.error.issues.map((issue) => ({
          field: issue.path.join(".") || "(root)",
          message: issue.message,
        }))
      );
    }
    const { limit, offset, ...filters } = query.data;
    const page = await listProducts({ ...filters, limit, offset });
    res.json({ data: page.products, total: page.total, limit, offset });
  })
);

/**
 * POST /api/admin/products
 *
 * Creates a product. Stock is never accepted here: new products start
 * uncounted (stock is NULL) and cannot be purchased until an opening count is
 * recorded through the inventory endpoint.
 */
adminRouter.post(
  "/products",
  asyncHandler(async (req: Request, res: Response) => {
    const input = parseBody(productCreateSchema, req.body);
    assertDatabaseConfigured();
    const product = await createProduct(input);
    await invalidateProductCache();
    res.setHeader("Cache-Control", "private, no-store");
    res.status(201).json({ data: product });
  })
);

/**
 * GET /api/admin/products/:id
 */
adminRouter.get(
  "/products/:id",
  asyncHandler(async (req: Request, res: Response) => {
    assertDatabaseConfigured();
    const product = await getProductById(parseId(req));
    res.json({ data: { ...product, gallery: await adminGallery(product.id, product.imageUrl) } });
  })
);

/**
 * PATCH /api/admin/products/:id
 *
 * Partial edit. The edit form may also send publicationStatus, but the status
 * column is only written when it was actually supplied, so an edit that leaves
 * the selector untouched cannot publish a draft by accident.
 */
adminRouter.patch(
  "/products/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const input = parseBody(productEditSchema, req.body);
    assertDatabaseConfigured();
    const id = parseId(req);
    const product = await updateProduct(id, input);
    await invalidateProductCache();
    res.setHeader("Cache-Control", "private, no-store");
    res.json({ data: product });
  })
);

/**
 * PATCH /api/admin/products/:id/publication
 *
 * Publish, unpublish (back to draft) or archive. Archived and draft products
 * disappear from the storefront on the next cache miss.
 */
adminRouter.patch(
  "/products/:id/publication",
  asyncHandler(async (req: Request, res: Response) => {
    const id = parseId(req);
    const { publicationStatus } = parseBody(publicationSchema, req.body);
    assertDatabaseConfigured();
    const product = await setPublicationStatus(id, publicationStatus);
    await invalidateProductCache();
    res.setHeader("Cache-Control", "private, no-store");
    res.json({ data: product });
  })
);

/**
 * GET /api/admin/products/:id/inventory
 *
 * The append-only movement history for one product, newest first.
 */
adminRouter.get(
  "/products/:id/inventory",
  asyncHandler(async (req: Request, res: Response) => {
    assertDatabaseConfigured();
    const id = parseId(req);
    const pagination = paginationSchema.safeParse(req.query);
    if (!pagination.success) throw AppError.badRequest("Invalid query.");
    const { limit, offset } = pagination.data;
    const result = await listMovements(id, limit, offset);
    res.json({ data: result.movements, total: result.total, limit, offset });
  })
);

/**
 * POST /api/admin/products/:id/inventory
 *
 * Records an opening count or a signed adjustment. The write goes through
 * origin_store.adjust_stock, so stock and history change together or not at
 * all; the actor is the verified admin id from requireAdmin, never the body.
 */
adminRouter.post(
  "/products/:id/inventory",
  asyncHandler(async (req: Request, res: Response) => {
    const id = parseId(req);
    const input = parseBody(stockAdjustmentSchema, req.body);
    assertDatabaseConfigured();
    const result = await adjustStock(id, input, adminActorId());
    await invalidateProductCache();
    res.setHeader("Cache-Control", "private, no-store");
    res.status(201).json({ data: result });
  })
);

/**
 * GET /api/admin/inventory
 *
 * Stock overview. Uncounted products (stock is NULL) are listed first so the
 * administrator knows what still needs a physical count. No quantity is ever
 * assumed: an uncounted product shows null, not zero.
 */
adminRouter.get(
  "/inventory",
  asyncHandler(async (req: Request, res: Response) => {
    assertDatabaseConfigured();
    const pagination = paginationSchema.safeParse(req.query);
    if (!pagination.success) throw AppError.badRequest("Invalid query.");
    const { limit, offset } = pagination.data;
    const result = await listInventory(limit, offset);
    res.json({
      data: result.products,
      total: result.total,
      uncounted: result.uncounted,
      limit,
      offset,
    });
  })
);

import { env } from "../config/env.js";
import { saveGallery } from "./gallery.js";
import {
  hasPgCode,
  isDatabaseConfigured,
  pgErrorCodes,
  query,
  queryOne,
  withTransaction,
} from "./db.js";
import { AppError } from "../middleware/error.js";
import type {
  ProductCreateInput,
  ProductEditInput,
  StockAdjustmentInput,
} from "./productInput.js";

/**
 * Admin catalogue and inventory persistence.
 *
 * Every query here runs on the least-privilege `origin_api` connection, so the
 * database — not this file — is the authority on what an administrator may do.
 * Stock is never written directly: it moves only through
 * origin_store.adjust_stock, which appends an inventory_movements row.
 */

/** Full admin view of a product, including columns hidden from the storefront. */
export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  category: string;
  imageUrl: string | null;
  isAvailable: boolean;
  createdAt: string;
  /** null means uncounted; it cannot be purchased until counted. */
  stock: number | null;
  sku: string | null;
  discountPrice: number | null;
  benefits: string[];
  ingredients: string | null;
  usageInstructions: string | null;
  publicationStatus: string;
}

export interface InventoryMovement {
  id: string;
  createdAt: string;
  kind: "opening" | "adjustment" | "sale" | "restock";
  stockBefore: number | null;
  delta: number;
  stockAfter: number;
  orderId: string | null;
  actorId: string | null;
  reason: string;
}

interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: string;
  category: string;
  image_url: string | null;
  is_available: boolean;
  created_at: Date | string;
  stock: number | null;
  sku: string | null;
  discount_price: string | null;
  benefits: string[] | null;
  ingredients: string | null;
  usage_instructions: string | null;
  publication_status: string;
}

interface MovementRow {
  id: string;
  created_at: Date | string;
  kind: InventoryMovement["kind"];
  stock_before: number | null;
  delta: number;
  stock_after: number;
  order_id: string | null;
  actor_id: string | null;
  reason: string;
}

const PRODUCT_COLUMNS = `
  id, name, slug, description, price, category, image_url, is_available, created_at,
  stock, sku, discount_price, benefits, ingredients, usage_instructions, publication_status`;

const MOVEMENT_COLUMNS = `
  id, created_at, kind, stock_before, delta, stock_after, order_id, actor_id, reason`;

/**
 * numeric columns come back as strings to avoid precision loss. Convert once,
 * here, so no route has to remember which fields are numeric.
 */
function toMoney(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error("Unexpected numeric value");
  return parsed;
}

function toTimestamp(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function toAdminProduct(row: AdminProductRow): AdminProduct {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    price: toMoney(row.price) ?? 0,
    category: row.category,
    imageUrl: row.image_url,
    isAvailable: row.is_available,
    createdAt: toTimestamp(row.created_at),
    stock: row.stock,
    sku: row.sku,
    discountPrice: toMoney(row.discount_price),
    benefits: row.benefits ?? [],
    ingredients: row.ingredients,
    usageInstructions: row.usage_instructions,
    publicationStatus: row.publication_status,
  };
}

function toMovement(row: MovementRow): InventoryMovement {
  return {
    id: row.id,
    createdAt: toTimestamp(row.created_at),
    kind: row.kind,
    stockBefore: row.stock_before,
    delta: row.delta,
    stockAfter: row.stock_after,
    orderId: row.order_id,
    actorId: row.actor_id,
    reason: row.reason,
  };
}

/** Reject the route early with a clear 503 instead of a connection error. */
export function assertDatabaseConfigured(): void {
  if (!isDatabaseConfigured()) {
    throw new AppError(
      503,
      "BACKEND_UNAVAILABLE",
      "Product management is unavailable: the database connection is not configured."
    );
  }
}

/**
 * Map a Postgres constraint failure to a client-safe message.
 * Constraint details are useful to an administrator and contain no secrets,
 * but the raw SQL is never returned.
 */
function translateWriteError(error: unknown): never {
  if (hasPgCode(error, pgErrorCodes.uniqueViolation)) {
    throw new AppError(409, "CONFLICT", "That slug or SKU is already in use.");
  }
  if (hasPgCode(error, pgErrorCodes.foreignKeyViolation)) {
    throw AppError.badRequest("Unknown category.");
  }
  if (hasPgCode(error, pgErrorCodes.checkViolation)) {
    throw AppError.badRequest(
      "The product violates a catalogue rule. Check price, discount and availability."
    );
  }
  if (hasPgCode(error, pgErrorCodes.insufficientPrivilege)) {
    // A grant is missing: this is a deployment problem, not the admin's fault.
    console.error("[admin] database permission denied — check 003_backend_access.sql");
    throw new AppError(
      503,
      "BACKEND_UNAVAILABLE",
      "Product management is unavailable: permissions are not configured."
    );
  }
  throw error;
}

/** Strip undefined keys so a PATCH never overwrites a column with null by accident. */
function presentFields(input: ProductEditInput): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined)
  );
}

export interface ListProductsOptions {
  category?: string;
  publicationStatus?: string;
  search?: string;
  limit: number;
  offset: number;
}

export interface ProductPage {
  products: AdminProduct[];
  total: number;
}

/** Admin listing: every product regardless of availability or publication state. */
export async function listProducts(options: ListProductsOptions): Promise<ProductPage> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (options.category) {
    values.push(options.category);
    conditions.push(`category = $${values.length}`);
  }
  if (options.publicationStatus) {
    values.push(options.publicationStatus);
    conditions.push(`publication_status = $${values.length}`);
  }
  if (options.search) {
    // Escape LIKE wildcards so a search for "%" does not match everything.
    const escaped = options.search.replace(/[\\%_]/g, (char) => `\\${char}`);
    values.push(`%${escaped}%`);
    conditions.push(`(name ILIKE $${values.length} OR slug ILIKE $${values.length}
                      OR coalesce(sku,'') ILIKE $${values.length})`);
  }

  const where = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";

  const countRow = await queryOne<{ total: string }>(
    `select count(*)::text as total from public.products ${where}`,
    values
  );

  values.push(options.limit, options.offset);
  const rows = await query<AdminProductRow>(
    `select ${PRODUCT_COLUMNS} from public.products ${where}
     order by created_at desc, id
     limit $${values.length - 1} offset $${values.length}`,
    values
  );

  return {
    products: rows.map(toAdminProduct),
    total: Number(countRow?.total ?? 0),
  };
}

export async function getProductById(id: string): Promise<AdminProduct> {
  const row = await queryOne<AdminProductRow>(
    `select ${PRODUCT_COLUMNS} from public.products where id = $1`,
    [id]
  );
  if (!row) throw AppError.notFound("Product not found.");
  return toAdminProduct(row);
}

/** The four categories seeded by the migration. Read-only reference data. */
export async function listCategories(): Promise<{ slug: string; name: string }[]> {
  return query<{ slug: string; name: string }>(
    `select slug, name from origin_store.categories order by display_order`
  );
}

export async function createProduct(input: ProductCreateInput): Promise<AdminProduct> {
  const columns = [
    "name", "slug", "description", "price", "category", "is_available",
    "sku", "discount_price", "benefits", "ingredients", "usage_instructions",
    "publication_status",
  ];
  const values: unknown[] = [
    input.name, input.slug, input.description, input.price, input.category,
    input.isAvailable, input.sku, input.discountPrice,
    input.benefits, input.ingredients, input.usageInstructions, input.publicationStatus,
  ];
  const placeholders = values.map((_, index) => `$${index + 1}`);

  try {
    return await withTransaction(async client => {
      const { rows: [row] } = await client.query<AdminProductRow>(
        `insert into public.products (${columns.join(",")})
         values (${placeholders.join(",")}) returning ${PRODUCT_COLUMNS}`, values);
      if (!row) throw new Error("Insert returned no row");
      const saved = input.gallery && await saveGallery(client, row, input.gallery, true);
      return { ...toAdminProduct(row), ...saved };
    });
  } catch (error) {
    return translateWriteError(error);
  }
}

/** Columns an edit may touch, in the order their input keys are mapped. */
const UPDATE_COLUMNS: Record<Exclude<keyof ProductEditInput, "gallery">, string> = {
  name: "name",
  slug: "slug",
  description: "description",
  price: "price",
  category: "category",
  isAvailable: "is_available",
  sku: "sku",
  discountPrice: "discount_price",
  benefits: "benefits",
  ingredients: "ingredients",
  usageInstructions: "usage_instructions",
  publicationStatus: "publication_status",
};

export async function updateProduct(
  id: string,
  input: ProductEditInput
): Promise<AdminProduct> {
  const { gallery, ...rest } = input;
  const fields = presentFields(rest);
  const entries = Object.entries(fields);
  if (!entries.length && !gallery) throw AppError.badRequest("No fields to update.");

  const values: unknown[] = [id];
  const assignments = entries.map(([key, value]) => {
    const column = UPDATE_COLUMNS[key as keyof typeof UPDATE_COLUMNS];
    if (!column) throw AppError.badRequest("Unknown field.");
    values.push(value);
    return `${column} = $${values.length}`;
  });

  try {
    return await withTransaction(async client => {
      const { rows: [row] } = await client.query<AdminProductRow>(assignments.length
        ? `update public.products set ${assignments.join(", ")} where id = $1 returning ${PRODUCT_COLUMNS}`
        : `select ${PRODUCT_COLUMNS} from public.products where id=$1 for update`, values);
      if (!row) throw AppError.notFound("Product not found.");
      const saved = gallery && await saveGallery(client, row, gallery, false);
      return { ...toAdminProduct(row), ...saved };
    });
  } catch (error) {
    return translateWriteError(error);
  }
}

/** Publish, unpublish or archive. Only the status column changes. */
export async function setPublicationStatus(
  id: string,
  status: string
): Promise<AdminProduct> {
  try {
    const row = await queryOne<AdminProductRow>(
      `update public.products set publication_status = $2
       where id = $1 returning ${PRODUCT_COLUMNS}`,
      [id, status]
    );
    if (!row) throw AppError.notFound("Product not found.");
    return toAdminProduct(row);
  } catch (error) {
    return translateWriteError(error);
  }
}

/**
 * Adjust stock through the database function.
 *
 * The function is SECURITY DEFINER and is the only path that can write
 * products.stock; it also appends the inventory_movements row, so a success
 * always means the history and the stock level agree.
 */
export async function adjustStock(
  id: string,
  input: StockAdjustmentInput,
  actorId: string
): Promise<{ product: AdminProduct; stock: number }> {
  try {
    const row = await queryOne<{ stock: number }>(
      `select origin_store.adjust_stock(slug, $2, $3, $4::uuid, $5) as stock
       from public.products where id = $1`,
      [id, input.delta, input.reason, actorId, input.opening]
    );
    if (!row) throw AppError.notFound("Product not found.");
    return { product: await getProductById(id), stock: row.stock };
  } catch (error) {
    // The function raises plain exceptions for domain rules; surface them as 400.
    if (hasPgCode(error, pgErrorCodes.insufficientPrivilege)) {
      console.error("[admin] stock adjustment denied — check 003_backend_access.sql");
      throw new AppError(
        503,
        "BACKEND_UNAVAILABLE",
        "Inventory is unavailable: permissions are not configured."
      );
    }
    const message = (error as Error)?.message ?? "";
    if (/Opening count required|Invalid stock adjustment/.test(message)) {
      throw AppError.badRequest(message);
    }
    throw error;
  }
}

/** History for one product, newest first. */
export async function listMovements(
  productId: string,
  limit: number,
  offset: number
): Promise<{ movements: InventoryMovement[]; total: number }> {
  const countRow = await queryOne<{ total: string }>(
    `select count(*)::text as total from origin_store.inventory_movements
     where product_id = $1`,
    [productId]
  );

  const rows = await query<MovementRow>(
    `select ${MOVEMENT_COLUMNS} from origin_store.inventory_movements
     where product_id = $1
     order by created_at desc, id desc
     limit $2 offset $3`,
    [productId, limit, offset]
  );

  return { movements: rows.map(toMovement), total: Number(countRow?.total ?? 0) };
}

/**
 * Stock overview for the inventory page: only counted/uncounted products and
 * their last movement, so the admin sees what still needs an opening count.
 */
export async function listInventory(limit: number, offset: number): Promise<{
  products: AdminProduct[];
  total: number;
  uncounted: number;
}> {
  const countRow = await queryOne<{ total: string; uncounted: string }>(
    `select count(*)::text as total,
            count(*) filter (where stock is null)::text as uncounted
     from public.products`
  );

  const rows = await query<AdminProductRow>(
    `select ${PRODUCT_COLUMNS} from public.products
     order by (stock is null) desc, name
     limit $1 offset $2`,
    [limit, offset]
  );

  return {
    products: rows.map(toAdminProduct),
    total: Number(countRow?.total ?? 0),
    uncounted: Number(countRow?.uncounted ?? 0),
  };
}

/**
 * The verified admin identity, in the shape the database expects.
 * requireAdmin guarantees ADMIN_USER_ID is a UUID before this is called.
 */
export function adminActorId(): string {
  if (!env.ADMIN_USER_ID) throw new AppError(503, "ADMIN_UNAVAILABLE", "Admin access is unavailable.");
  return env.ADMIN_USER_ID;
}

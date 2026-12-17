import { Router, type Request, type Response } from "express";
import { z } from "zod";
import {
  PRODUCTS_TABLE,
  PRODUCT_COLUMNS,
  supabase,
  type ProductRow,
} from "../lib/supabase.js";
import {
  cacheGet,
  cacheSet,
  cacheKeys,
  PRODUCT_CACHE_TTL_SECONDS,
} from "../lib/cache.js";
import { AppError, asyncHandler } from "../middleware/error.js";

export const productsRouter: Router = Router();

/** Shape returned to clients. Derived from the live `products` schema. */
export interface ProductDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  category: string;
  imageUrl: string | null;
  isAvailable: boolean;
  createdAt: string;
}

function toDto(row: ProductRow): ProductDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    price: row.price,
    category: row.category,
    imageUrl: row.image_url,
    isAvailable: row.is_available,
    createdAt: row.created_at,
  };
}

const slugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required")
    .max(200, "Slug is too long")
    .regex(/^[a-z0-9-]+$/, "Slug may contain only lowercase letters, numbers and hyphens"),
});

/**
 * GET /api/products
 *
 * Returns every available product. Cached for 60 seconds.
 */
productsRouter.get(
  "/products",
  asyncHandler(async (_req: Request, res: Response) => {
    const cacheKey = cacheKeys.productList();

    const cached = await cacheGet<ProductDto[]>(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      res.status(200).json({ data: cached, count: cached.length });
      return;
    }

    const { data, error } = await supabase
      .from(PRODUCTS_TABLE)
      .select(PRODUCT_COLUMNS)
      .eq("is_available", true)
      .order("created_at", { ascending: true });

    if (error) {
      console.error(`[products] list query failed: ${error.message}`);
      throw AppError.upstream("Unable to load products.");
    }

    const products = ((data ?? []) as ProductRow[]).map(toDto);

    await cacheSet(cacheKey, products, PRODUCT_CACHE_TTL_SECONDS);

    res.setHeader("X-Cache", "MISS");
    res.status(200).json({ data: products, count: products.length });
  })
);

/**
 * GET /api/products/:slug
 *
 * Returns a single available product, or 404 if it does not exist or is not
 * available. Cached for 60 seconds.
 */
productsRouter.get(
  "/products/:slug",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = slugParamSchema.safeParse(req.params);
    if (!parsed.success) {
      throw AppError.badRequest(
        "Invalid product slug.",
        parsed.error.issues.map((issue) => issue.message)
      );
    }

    const { slug } = parsed.data;
    const cacheKey = cacheKeys.productBySlug(slug);

    const cached = await cacheGet<ProductDto>(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      res.status(200).json({ data: cached });
      return;
    }

    const { data, error } = await supabase
      .from(PRODUCTS_TABLE)
      .select(PRODUCT_COLUMNS)
      .eq("slug", slug)
      .eq("is_available", true)
      .maybeSingle();

    if (error) {
      console.error(`[products] detail query failed: ${error.message}`);
      throw AppError.upstream("Unable to load product.");
    }

    if (!data) {
      throw AppError.notFound("Product not found.");
    }

    const product = toDto(data as ProductRow);
    await cacheSet(cacheKey, product, PRODUCT_CACHE_TTL_SECONDS);

    res.setHeader("X-Cache", "MISS");
    res.status(200).json({ data: product });
  })
);

import { z } from "zod";
import { AppError } from "../middleware/error.js";
import { isCloudinaryImage } from "./productInput.js";
import { PRODUCT_COLUMNS, PRODUCTS_TABLE, supabase, type ProductRow } from "./supabase.js";

import { queryOne } from "./db.js";

const ORDER_LIMIT = 10;

/** Explicit allowlist shared by the list, detail and uncached checkout reads. */
export function toStorefrontProduct(row: ProductRow) {
  const available = row.is_available && row.can_purchase === true;
  const sale = row.storefront_price;
  const discounted = Number.isFinite(sale) && sale >= 0 && sale < row.price;

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    price: discounted ? sale : row.price,
    originalPrice: discounted ? row.price : null,
    category: row.category,
    imageUrl: row.image_url && isCloudinaryImage(row.image_url) ? row.image_url : null,
    isAvailable: available,
    availability: available ? "available" : "unavailable",
    maxQuantity: ORDER_LIMIT,
    createdAt: row.created_at,
  };
}

export type ProductDto = ReturnType<typeof toStorefrontProduct>;

const checkoutItems = z.array(z.strictObject({
  productId: z.uuid().toLowerCase(),
  quantity: z.number().int().positive().max(ORDER_LIMIT),
})).min(1).max(100);

export function normalizeCheckoutItems(input: unknown) {
  const parsed = checkoutItems.safeParse(input);
  if (!parsed.success) throw AppError.badRequest("Invalid shopping bag.");

  const quantities = new Map<string, number>();
  for (const { productId, quantity } of parsed.data) {
    const total = (quantities.get(productId) ?? 0) + quantity;
    if (total > ORDER_LIMIT) throw AppError.badRequest("Limit of 10 per product per order.");
    quantities.set(productId, total);
  }
  return Array.from(quantities, ([productId, quantity]) => ({ productId, quantity }))
    .sort((a, b) => a.productId.localeCompare(b.productId));
}

/** Preflight through storefront RLS. Placement rechecks stock and prices under row locks. */
export async function verifyCheckoutBag(input: unknown) {
  const items = normalizeCheckoutItems(input);
  const quantities = new Map(items.map(i => [i.productId, i.quantity]));
  const { data, error } = await supabase.from(PRODUCTS_TABLE)
    .select(PRODUCT_COLUMNS).eq("is_available", true).in("id", [...quantities.keys()]);
  if (error) throw AppError.upstream("Unable to verify the shopping bag.");

  const products = new Map(data.map(toStorefrontProduct).map((p) => [p.id, p]));
  const lines = Array.from(quantities, ([id, quantity]) => {
    const product = products.get(id);
    if (!product?.isAvailable) {
      throw AppError.conflict("Insufficient stock.");
    }
    return { slug: product.slug, quantity, unitPrice: product.price };
  });

  // Only the private connection compares requested amounts with actual stock.
  // Return a single verdict for the entire bag, never per-item inventory.
  const result = await queryOne<{ sufficient: boolean }>(
    `select not exists (
       select from unnest($1::uuid[], $2::int[]) as request(id, qty)
       where not exists (
         select from public.products p where p.id = request.id
           and p.publication_status = 'published' and p.is_available
           and p.stock >= request.qty
       )
     ) as sufficient`,
    [[...quantities.keys()], [...quantities.values()]]
  );
  if (!result?.sufficient) throw AppError.conflict("Insufficient stock.");
  return { items, lines };
}

export async function validateCheckoutItems(input: unknown) {
  return (await verifyCheckoutBag(input)).lines;
}

import { z } from "zod";

/**
 * Validation for admin product writes.
 *
 * The rules mirror the constraints already enforced by 001_foundation.sql, so a
 * request that passes here is still checked by the database — validation here
 * exists to return a precise 400 instead of a raw constraint name, not to
 * replace the database guarantees.
 */

export const CATEGORY_SLUGS = ["skincare", "haircare", "makeup", "accessories"] as const;
export const PUBLICATION_STATUSES = ["draft", "published", "archived"] as const;

export type CategorySlug = (typeof CATEGORY_SLUGS)[number];
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

/** numeric(…,2) columns reject any value with a third decimal place. */
const money = z
  .number()
  .finite()
  .min(0)
  .max(999_999_999_999)
  .refine((value) => Number(value.toFixed(2)) === value, "At most two decimal places");

const slug = z
  .string()
  .trim()
  .min(1, "Slug is required")
  .max(200, "Slug is too long")
  .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and hyphens only");

/**
 * Nullable free text. Omitted and empty both mean "not provided" (null).
 * No `.default()` here: a PATCH that omits a field must leave it untouched, and
 * Zod keeps defaults through `.partial()`, which would silently null it.
 */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} is too long`)
    .transform((value) => (value === "" ? null : value))
    .nullable();

const optionalSku = z
  .string()
  .trim()
  .max(100, "SKU is too long")
  .transform((value) => (value === "" ? null : value))
  .nullable();

/** Public uploaded images only. Exclude fetch URLs, credentials and path traversal. */
export function isCloudinaryImage(value: string): boolean {
  if (!/^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/[^\s?#\\]+$/.test(value)) return false;
  try {
    const path = new URL(value).pathname;
    if (path !== value.slice("https://res.cloudinary.com".length)) return false;
    const segments = path.split("/").slice(4);
    const filename = decodeURIComponent(segments.at(-1) ?? "");
    if (filename.includes(".") && !/^.+\.(avif|gif|jpe?g|png|webp|heic|jxl|tiff?|bmp)$/i.test(filename)) return false;
    return segments.every((part) => {
      const decoded = decodeURIComponent(part);
      return decoded.trim().length > 0 && !/[/\\?#%\p{Cc}]/u.test(decoded)
        && decoded !== "." && decoded !== "..";
    });
  } catch {
    return false;
  }
}

const imageUrl = z
  .string()
  .trim()
  .max(2048)
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .refine(
    (value) => value === null || isCloudinaryImage(value),
    "Use a Cloudinary URL like https://res.cloudinary.com/my-cloud/image/upload/product.webp"
  );

const benefits = z
  .array(z.string().trim().min(1).max(200))
  .max(12, "At most 12 benefits")
  .transform((values) => Array.from(new Set(values)));

/**
 * Fields an administrator may set, with no defaults. Shared by create and edit
 * so the two can never drift; `.strict()` rejects `stock` and any other unknown
 * key, which is how the "stock is only changed through inventory" rule is kept.
 */
const productFields = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(160, "Name is too long"),
    slug,
    description: optionalText(5000, "Description"),
    price: money,
    category: z.enum(CATEGORY_SLUGS),
    imageUrl,
    isAvailable: z.boolean(),
    sku: optionalSku,
    discountPrice: money.nullable(),
    benefits,
    ingredients: optionalText(5000, "Ingredients"),
    usageInstructions: optionalText(5000, "Usage instructions"),
    publicationStatus: z.enum(PUBLICATION_STATUSES),
  })
  .strict();

/**
 * Create body. Defaults live only here, so a new product is a draft with no
 * discount, no SKU and no image unless the administrator supplies them.
 */
export const productCreateSchema = productFields.extend({
  description: optionalText(5000, "Description").default(null),
  imageUrl: imageUrl.default(null),
  isAvailable: z.boolean().default(false),
  sku: optionalSku.default(null),
  discountPrice: money.nullable().default(null),
  benefits: benefits.default([]),
  ingredients: optionalText(5000, "Ingredients").default(null),
  usageInstructions: optionalText(5000, "Usage instructions").default(null),
  // New products start as drafts unless publishing is requested explicitly.
  publicationStatus: z.enum(PUBLICATION_STATUSES).default("draft"),
});

/**
 * Edit body: every field optional, and an omitted field is absent from the
 * result rather than reset to a default. Publication is handled separately on
 * the edit form (see productEditSchema) so a plain edit cannot publish.
 */
export const productUpdateSchema = productFields.omit({ publicationStatus: true }).partial();

/** Edit body from the product form, which also offers the publication selector. */
export const productEditSchema = productFields.partial();

/**
 * PATCH body for the publication endpoints. Separate from the edit schema so a
 * status change cannot smuggle in unrelated field edits.
 */
export const publicationSchema = z
  .object({ publicationStatus: z.enum(PUBLICATION_STATUSES) })
  .strict();

export const stockAdjustmentSchema = z
  .object({
    /** Signed change. Ignored when `opening` is true, where it is the counted quantity. */
    delta: z.number().int().min(-1_000_000).max(1_000_000),
    reason: z.string().trim().min(1, "A reason is required").max(500, "Reason is too long"),
    /**
     * True only for the first, physical count. The database rejects a second
     * opening entry and rejects opening a product that already has stock.
     */
    opening: z.boolean().default(false),
  })
  .strict()
  .refine((value) => value.opening || value.delta !== 0, {
    message: "An adjustment must change the stock level",
    path: ["delta"],
  })
  .refine((value) => !value.opening || value.delta >= 0, {
    message: "An opening count cannot be negative",
    path: ["delta"],
  });

export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductEditInput = z.infer<typeof productEditSchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

/** Product reference accepted in a URL. IDs are UUIDs in the live schema. */
export const productIdSchema = z.uuid("Invalid product id");

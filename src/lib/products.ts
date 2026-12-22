import { cache } from "react";
import { isValidCategorySlug } from "@/data/categories";
import { productMedia } from "@/data/products";
import type { Product } from "@/types";

const slugPattern = /^[a-z0-9-]{1,200}$/;
const delivery = /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/[^\s?#\\]+$/;

function toProduct(row: unknown): Product {
  if (!row || typeof row !== "object") throw new Error("Invalid product");
  const { id, slug, name, description, category, price, originalPrice,
    imageUrl, images, isAvailable, availability, maxQuantity, benefits, ingredients, usageInstructions } =
    row as Record<string, unknown>;
  if (
    typeof id !== "string" || !id ||
    typeof slug !== "string" || !slugPattern.test(slug) ||
    typeof name !== "string" || !name ||
    typeof category !== "string" || !isValidCategorySlug(category) ||
    typeof price !== "number" || !Number.isFinite(price) || price < 0 ||
    typeof isAvailable !== "boolean" ||
    (description !== null && typeof description !== "string") ||
    (imageUrl !== null && typeof imageUrl !== "string")
  ) throw new Error("Invalid product fields");

  const media = productMedia.get(slug);
  const remote = imageUrl && delivery.test(imageUrl) ? imageUrl : null;
  const gallery = Array.isArray(images) ? images.flatMap(image =>
    typeof image?.url === "string" && delivery.test(image.url) && typeof image.alt === "string"
      ? [{ src: image.url as string, alt: image.alt.trim() ? image.alt as string : name }] : []
  ) : [];
  // A legacy or incomplete response must never enable purchases.
  const available = isAvailable && availability === "available" && maxQuantity === 10;
  return {
    id, slug, name, category,
    description: description ?? undefined,
    benefits: Array.isArray(benefits)
      ? benefits.filter((value): value is string => typeof value === "string" && !!value.trim())
      : undefined,
    ingredients: typeof ingredients === "string" ? ingredients.trim() : undefined,
    usageInstructions: typeof usageInstructions === "string" ? usageInstructions.trim() : undefined,
    unitPrice: price,
    originalPrice: typeof originalPrice === "number" && Number.isFinite(originalPrice)
      && originalPrice > price ? originalPrice : null,
    maxQuantity: 10,
    status: available ? "available" : "unavailable",
    isLaunchProduct: media?.launch,
    volume: media?.volume,
    images: gallery,
    image: gallery[0] ?? {
      src: remote ?? media?.src ?? "/icon.svg",
      alt: remote ? name : media?.alt ?? name,
    },
  };
}

async function requestProducts(slug?: string): Promise<unknown> {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!base) throw new Error("Missing NEXT_PUBLIC_API_URL");
  const response = await fetch(`${base}/api/products${slug ? "/" + slug : ""}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (slug && response.status === 404) return null;
  if (!response.ok) throw new Error(`Product API returned ${response.status}`);
  const body = await response.json();
  if (body?.data == null) throw new Error("Missing product data");
  return body.data;
}

// Share one catalogue snapshot across server components in each request.
export const getProducts = cache(async (): Promise<Product[]> => {
  const data = await requestProducts();
  if (!Array.isArray(data)) throw new Error("Invalid product list");
  return data.map(toProduct);
});

export const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  if (!slugPattern.test(slug)) return null;
  const data = await requestProducts(slug);
  if (data === null) return null;
  const product = toProduct(data);
  if (product.slug !== slug) throw new Error("Unexpected product slug");
  return product;
});

"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { productMedia } from "@/data/products";
import type { Product } from "@/types";

export function ProductImage({ product, ...props }: Omit<ImageProps, "src" | "alt"> & { product: Product }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const { src, alt } = product.image;
  // Next chooses responsive widths. Limit the origin fetch for managed originals.
  const optimized = src.includes("/the-origin/products/")
    ? src.replace("/image/upload/", props.sizes === "80px"
      ? "/image/upload/c_limit,w_200,q_auto,f_auto/" : "/image/upload/c_limit,w_1600,q_auto,f_auto/")
    : src;
  const fallback = productMedia.get(product.slug)?.src ?? "/icon.svg";
  return (
    <Image
      {...props}
      src={failedUrl === src ? fallback : optimized}
      alt={alt}
      onError={src.startsWith("https://") ? () => setFailedUrl(src) : undefined}
    />
  );
}

export function ProductPrice({ product }: { product: Product }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className="text-brand-primary">
        {product.originalPrice !== null && <span className="sr-only">Sale price </span>}
        Rs. {product.unitPrice.toLocaleString("en-PK")}
      </span>
      {product.originalPrice !== null && (
        <del className="text-[0.85em] text-text-muted">
          <span className="sr-only">Original price </span>
          Rs. {product.originalPrice.toLocaleString("en-PK")}
        </del>
      )}
    </span>
  );
}

export function purchaseMessage(product: Product, remaining: number) {
  if (product.status !== "available") return "Temporarily unavailable";
  return remaining <= 0 ? "Limit of 10 per order" : null;
}

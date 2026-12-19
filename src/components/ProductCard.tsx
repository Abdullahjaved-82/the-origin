"use client";

import Link from "next/link";
import type { Product } from "@/types";
import { ProductImage, ProductPrice } from "./ProductOffer";
import { bagError, usePurchase } from "./shopping/usePurchase";
import "./shopping/card.css";

export function ProductCard({
  product,
  sizes = "(max-width: 699px) 92vw, (max-width: 1250px) 44vw, 540px",
  eager = false,
}: {
  product: Product;
  sizes?: string;
  eager?: boolean;
}) {
  const href = "/products/" + product.slug;
  const { purchase, disabled, label, feedback } = usePurchase(product);
  const alternate = product.images.find((image) => image.src !== product.image.src);
  return (
    <article className="essential">
      <Link href={href} className="essential-photo" aria-label={"View " + product.name}>
        <ProductImage
          product={product}
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          className={product.image.src.startsWith("/images/home/") ? "object-cover" : "object-contain"}
        />
        {alternate && (
          <ProductImage
            product={{ ...product, image: alternate }}
            fill
            sizes={sizes}
            aria-hidden="true"
            className="alternate object-contain"
          />
        )}
      </Link>
      <div className="essential-info">
        <h3>
          <Link href={href}>{product.name}</Link>
        </h3>
        <ProductPrice product={product} />
      </div>
      <button
        type="button"
        className="shop-action"
        onClick={() => purchase()}
        disabled={disabled}
        data-added={feedback === "added"}
        aria-live="polite"
        aria-label={label + " — " + product.name}
      >
        {label}
      </button>
      {feedback === "error" && <p role="alert">{bagError}</p>}
    </article>
  );
}

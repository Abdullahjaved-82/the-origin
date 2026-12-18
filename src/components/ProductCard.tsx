"use client";

import { useState } from "react";
import { ProductImage, ProductPrice, purchaseMessage } from "@/components/ProductOffer";
import Link from "next/link";
import { Product } from "@/types";
import { useCart } from "@/context/CartContext";

export interface ProductCardProps {
  product: Product;
  /** Layout style: 'split' for homepage showcase, 'grid' for category & catalogue listings */
  layout?: "split" | "grid";
}

export function ProductCard({ product, layout = "split" }: ProductCardProps) {
  const productHref = `/products/${product.slug}`;
  const { addItem, items } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const inBag = items.find((item) => item.productId === product.id)?.quantity ?? 0;
  const remaining = Math.max(0, product.maxQuantity - inBag);
  const message = purchaseMessage(product, remaining);

  const handleQuickAdd = (e: React.MouseEvent) => {
    if (message) return;
    e.preventDefault();
    e.stopPropagation();

    const added = addItem(product.id, 1);
    if (added) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1500);
    }
  };

  const quickAdd = (
    <button
      type="button"
      onClick={handleQuickAdd}
      disabled={!!message}
      aria-label={message ? `${product.name} — ${message}` : `Add ${product.name} to cart`}
      className={
        message
          ? "text-xs font-medium text-text-secondary text-right cursor-not-allowed"
          : "size-9 shrink-0 rounded-full border border-border text-lg text-brand-primary hover:bg-brand-primary hover:text-canvas transition-colors"
      }
    >
      {message ?? (justAdded ? "✓" : "+")}
    </button>
  );

  // 1. Grid layout for category and catalogue pages
  if (layout === "grid") {
    return (
      <article className="group relative flex flex-col bg-surface-tint/80 border border-border-subtle hover:border-brand-accent/50 transition-all duration-300 overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:shadow-[0_12px_24px_rgba(42,45,37,0.07)]">
        {/* Product Image Area */}
        <Link
          href={productHref}
          className="relative w-full aspect-square bg-[#F2EDE4]/60 flex items-center justify-center p-5 sm:p-6 overflow-hidden block"
          aria-label={`View details for ${product.name}`}
        >
          {/* Status / Launch Badge */}
          {product.isLaunchProduct ? (
            <span className="absolute top-3 left-3 z-10 bg-brand-primary text-canvas text-[9px] tracking-[0.22em] uppercase font-sans font-medium px-2.5 py-1">
              Launch Essential
            </span>
          ) : null}

          <div className="relative w-full h-full transition-transform duration-500 group-hover:scale-105">
            <ProductImage
              product={product}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1440px) 33vw, 25vw"
              className="object-contain object-center p-2"
            />
          </div>
        </Link>

        {/* Product Details Area */}
        <div className="relative flex-1 flex flex-col justify-between p-4 sm:p-6 bg-surface-tint">
          <div className="space-y-2.5">
            {product.category && (
              <span className="block text-[10px] tracking-[0.25em] text-text-muted uppercase font-sans font-medium">
                {product.category}
              </span>
            )}

            <h3 className="font-serif text-base sm:text-lg text-brand-primary font-normal leading-snug group-hover:text-brand-accent transition-colors">
              <Link href={productHref}>{product.name}</Link>
            </h3>

            {/* Minimalist divider line */}
            <div className="w-8 h-[1px] bg-border transition-all duration-300 group-hover:w-12 group-hover:bg-brand-accent" />

            {/* Volume / Description hint if available */}
            {product.volume && <p className="text-[11px] text-text-muted font-sans">{product.volume}</p>}
          </div>

          {/* Price & Quick Action Row */}
          <div className="flex flex-wrap gap-2 items-center justify-between pt-4 mt-2 border-t border-border-subtle/50">
            <span className="text-xs sm:text-sm text-text-secondary font-sans font-medium">
              <ProductPrice product={product} />
            </span>

            {quickAdd}
          </div>
        </div>
      </article>
    );
  }

  const alternate = product.images.find((image) => image.src !== product.image.src);
  return (
    <article className="essential">
      <Link href={productHref} className="essential-photo" aria-label={"View " + product.name}>
        <ProductImage
          product={product}
          fill
          sizes="(max-width: 699px) 92vw, (max-width: 1250px) 44vw, 540px"
          className={product.image.src.startsWith("/images/home/") ? "object-cover" : "object-contain"}
        />
        {alternate && (
          <ProductImage
            product={{ ...product, image: alternate }}
            fill
            sizes="(max-width: 699px) 92vw, 45vw"
            className="alternate object-contain"
          />
        )}
      </Link>
      <div className="essential-meta">
        <span>{product.category}</span>
        <span>{product.status === "available" ? "In stock" : "Unavailable"}</span>
      </div>
      <div className="essential-info">
        <h3>
          <Link href={productHref}>{product.name}</Link>
        </h3>
        <ProductPrice product={product} />
      </div>
      <button
        type="button"
        disabled={!!message}
        onClick={handleQuickAdd}
        className="shop-action w-full"
        aria-live="polite"
        aria-label={(message ?? (justAdded ? "Added to Bag" : "Add to Bag")) + " — " + product.name}
      >
        {message ?? (justAdded ? "Added to Bag ✓" : "Add to Bag")}
      </button>
    </article>
  );
}

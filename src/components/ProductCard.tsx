"use client";

import { useState } from "react";
import Image from "next/image";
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
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const isComingSoon = product.status === "coming-soon" || product.isComingSoon;

  const handleQuickAdd = (e: React.MouseEvent) => {
    if (isComingSoon) return;
    e.preventDefault();
    e.stopPropagation();

    const added = addItem(product.id, 1);
    if (added) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1500);
    }
  };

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
          ) : isComingSoon ? (
            <span className="absolute top-3 left-3 z-10 bg-canvas/90 text-text-muted text-[9px] tracking-[0.22em] uppercase font-sans font-medium px-2.5 py-1 border border-border-subtle">
              Coming Soon
            </span>
          ) : null}

          <div className="relative w-full h-full transition-transform duration-500 group-hover:scale-105">
            <Image
              src={product.image.src}
              alt={product.image.alt}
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
              <Link href={productHref}>
                {product.name}
              </Link>
            </h3>

            {/* Minimalist divider line */}
            <div className="w-8 h-[1px] bg-border transition-all duration-300 group-hover:w-12 group-hover:bg-brand-accent" />

            {/* Volume / Description hint if available */}
            {product.volume && (
              <p className="text-[11px] text-text-muted font-sans">
                {product.volume}
              </p>
            )}
          </div>

          {/* Price & Quick Action Row */}
          <div className="flex items-center justify-between pt-4 mt-2 border-t border-border-subtle/50">
            <span className="text-xs sm:text-sm text-text-secondary font-sans font-medium">
              {product.price}
            </span>

            {isComingSoon ? (
              <Link
                href={productHref}
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-full border border-border flex items-center justify-center text-text-muted hover:border-brand-primary hover:text-brand-primary transition-all duration-200"
                aria-label={`Preview ${product.name}`}
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 4.5v15m7.5-7.5h-15"
                  />
                </svg>
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleQuickAdd}
                className={`w-9 h-9 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  justAdded
                    ? "bg-brand-accent border-brand-accent text-canvas"
                    : "border-border text-text-primary hover:bg-brand-primary hover:text-canvas hover:border-brand-primary"
                }`}
                aria-label={`Add ${product.name} to cart`}
              >
                {justAdded ? (
                  <span className="text-xs font-bold leading-none">✓</span>
                ) : (
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.75"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 4.5v15m7.5-7.5h-15"
                    />
                  </svg>
                )}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  // 2. Responsive split layout for homepage showcase ("The First Essentials")
  // Adapts naturally from vertical card on narrow mobile (<480px) to horizontal split on tablet & desktop
  return (
    <article className="group relative flex flex-col min-[480px]:flex-row items-stretch bg-surface-tint/80 border border-border-subtle hover:border-brand-accent/50 transition-all duration-300 overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_20px_rgba(42,45,37,0.06)]">
      {/* Product Image Container */}
      <Link
        href={productHref}
        className="relative w-full min-[480px]:w-1/2 min-h-[180px] sm:min-h-[210px] bg-[#F2EDE4]/60 flex items-center justify-center p-4 overflow-hidden block"
        aria-label={`View details for ${product.name}`}
      >
        <div className="relative w-full h-full min-h-[150px] transition-transform duration-500 group-hover:scale-105">
          <Image
            src={product.image.src}
            alt={product.image.alt}
            fill
            sizes="(max-width: 480px) 100vw, (max-width: 768px) 50vw, (max-width: 1200px) 30vw, 20vw"
            className="object-contain object-center"
          />
        </div>
      </Link>

      {/* Product Information Container */}
      <div className="relative w-full min-[480px]:w-1/2 flex flex-col justify-between p-4 sm:p-6 bg-surface-tint">
        <div className="space-y-3">
          <h3 className="font-serif text-base sm:text-lg text-brand-primary font-normal leading-snug">
            <Link href={productHref} className="hover:text-brand-accent transition-colors">
              {product.name}
            </Link>
          </h3>

          {/* Minimalist divider line */}
          <div className="w-8 h-[1px] bg-border transition-all duration-300 group-hover:w-12 group-hover:bg-brand-accent" />

          {/* Price or Availability */}
          <p className="text-xs sm:text-sm text-text-secondary font-sans font-medium">
            {product.price}
          </p>
        </div>

        {/* Quick Action Link / Button (Bottom Right) */}
        <div className="flex justify-end pt-4">
          {isComingSoon ? (
            <Link
              href={productHref}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-full border border-border flex items-center justify-center text-text-muted hover:border-brand-primary hover:text-brand-primary transition-all duration-200"
              aria-label={`Preview ${product.name}`}
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.75"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 4.5v15m7.5-7.5h-15"
                />
              </svg>
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              className={`w-9 h-9 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                justAdded
                  ? "bg-brand-accent border-brand-accent text-canvas"
                  : "border-border text-text-primary hover:bg-brand-primary hover:text-canvas hover:border-brand-primary"
              }`}
              aria-label={`Add ${product.name} to cart`}
            >
              {justAdded ? (
                <span className="text-xs font-bold leading-none">✓</span>
              ) : (
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 4.5v15m7.5-7.5h-15"
                  />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

"use client";

import { useState } from "react";
import { ProductImage, ProductPrice, purchaseMessage } from "@/components/ProductOffer";
import Link from "next/link";
import { Product } from "@/types";
import { ProductCard } from "@/components/ProductCard";
import { useCart } from "@/context/CartContext";

interface ProductDetailProps {
  product: Product;
  relatedProducts: Product[];
}

export function ProductDetail({ product, relatedProducts }: ProductDetailProps) {
  const [selected, setSelected] = useState(0);
  const active = product.images[selected] ?? product.image;
  const [requested, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  const { addItem, items } = useCart();

  const inBag = items.find((item) => item.productId === product.id)?.quantity ?? 0;
  const remaining = Math.max(0, product.maxQuantity - inBag);
  const message = purchaseMessage(product, remaining);

  const quantity = Math.min(requested, remaining);

  const handleAddToCart = () => {
    if (message) return;
    const added = addItem(product.id, quantity);
    if (added) {
      setAddedToCart(true);
      setTimeout(() => {
        setAddedToCart(false);
      }, 3500);
    }
  };

  return (
    <article className="w-full bg-canvas py-6 sm:py-12 px-3 sm:px-6 lg:px-12">
      <div className="max-w-7xl mx-auto space-y-12 sm:space-y-16 lg:space-y-24">
        {/* Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumbs"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tracking-[0.2em] uppercase font-sans text-text-muted"
        >
          <Link
            href="/"
            className="hover:text-brand-accent transition-colors duration-200"
          >
            Home
          </Link>
          <span className="text-border">/</span>
          <Link
            href="/products"
            className="hover:text-brand-accent transition-colors duration-200"
          >
            Catalogue
          </Link>
          <span className="text-border">/</span>
          <Link
            href={`/${product.category}`}
            className="hover:text-brand-accent transition-colors duration-200 capitalize"
          >
            {product.category}
          </Link>
          <span className="text-border">/</span>
          <span className="text-brand-primary font-medium truncate max-w-[160px] sm:max-w-none">
            {product.name}
          </span>
        </nav>

        {/* Main Product Presentation (Two Column Grid) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-16 items-start">
          {/* Left Column: Large Product Image Area */}
          <div className="lg:col-span-6 xl:col-span-7">
            <div className="relative w-full aspect-square sm:aspect-[4/3] lg:aspect-square max-h-[580px] bg-[#F2EDE4]/60 border border-border-subtle flex items-center justify-center p-6 sm:p-12 overflow-hidden shadow-[0_4px_20px_rgba(42,45,37,0.03)]">
              {/* Status Badge */}
              {product.isLaunchProduct ? (
                <span className="absolute top-3 left-3 sm:top-4 sm:left-4 z-10 bg-brand-primary text-canvas text-[9px] sm:text-[10px] tracking-[0.24em] uppercase font-sans font-medium px-2.5 sm:px-3 py-1 sm:py-1.5 shadow-sm">
                  Launch Essential
                </span>
              ) : null}

              <div className="relative w-full h-full max-w-[420px] max-h-[420px]">
                <ProductImage product={{ ...product, image: active }}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-contain object-center"
                />
              </div>
            </div>
            {product.images.length > 1 && (
              <div className="mt-4 flex gap-3 overflow-x-auto p-1" role="group" aria-label="Product images">
                {product.images.map((image, index) => (
                  <button key={image.src} type="button" aria-pressed={index === selected}
                    aria-label={`Show image ${index + 1} of ${product.images.length}, ${image.alt}`}
                    onClick={() => setSelected(index)}
                    className="relative size-16 shrink-0 rounded-md border border-border-subtle bg-surface-tint transition-colors hover:border-brand-accent aria-pressed:ring-2 aria-pressed:ring-brand-primary sm:size-20">
                    <ProductImage product={{ ...product, image }} fill sizes="80px" className="object-contain p-1" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Product Information & Purchase Controls */}
          <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center space-y-6 lg:pl-4">
            {/* Category & Title */}
            <div className="space-y-3">
              <span className="text-xs tracking-[0.28em] text-brand-accent uppercase font-sans font-medium block">
                {product.category}
              </span>

              <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-normal text-brand-primary tracking-tight leading-tight">
                {product.name}
              </h1>

              {/* Volume / Format Specification */}
              {product.volume && (
                <p className="text-xs text-text-muted font-sans tracking-wider">
                  {product.volume}
                </p>
              )}

              {/* Minimalist divider */}
              <div className="w-12 h-[1px] bg-border my-4" />

              {/* Price */}
              <div className="text-xl sm:text-2xl font-serif text-brand-primary font-normal">
                <ProductPrice product={product} />
              </div>
            </div>

            {/* Description */}
            {product.description && (
              <p className="text-sm sm:text-base text-text-secondary leading-relaxed font-sans pt-1">
                {product.description}
              </p>
            )}

            {/* Availability Status Indicator */}
            <div className="flex items-center space-x-2 text-xs font-sans">
              <span
                className={`w-2 h-2 rounded-full flex-shrink-0 ${
                  message ? "bg-amber-600/70" : "bg-[#748366]"
                }`}
              />
              <span className="text-text-secondary tracking-wide">
                {message ?? "In stock"}
              </span>
            </div>

            {/* Purchase Action Box */}
            <div className="pt-4 border-t border-border-subtle/80 space-y-4">
              {!message ? (
                <>
                  {/* Quantity Selector */}
                  <div className="flex items-center space-x-4">
                    <span className="text-xs tracking-wider uppercase font-sans text-text-muted">
                      Quantity:
                    </span>
                    <div className="inline-flex items-center border border-border bg-surface">
                      <button
                        type="button"
                        onClick={() => setQuantity(quantity - 1)}
                        disabled={quantity <= 1}
                        className="w-10 h-10 flex items-center justify-center text-brand-primary hover:bg-canvas-subtle transition-colors disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent text-sm"
                        aria-label="Decrease quantity"
                      >
                        –
                      </button>
                      <span className="w-10 text-center text-xs font-sans font-medium text-brand-primary">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(quantity + 1)}
                        disabled={quantity >= remaining}
                        className="w-10 h-10 flex items-center justify-center text-brand-primary hover:bg-canvas-subtle transition-colors disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent text-sm"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Add to Cart Button */}
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className={`w-full min-h-[48px] py-4 px-8 text-xs tracking-[0.24em] uppercase font-sans font-medium transition-all duration-300 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                      addedToCart
                        ? "bg-brand-accent text-canvas"
                        : "bg-brand-primary text-canvas hover:bg-brand-primary-hover active:translate-y-0.5"
                    }`}
                  >
                    {addedToCart ? "Added to Bag ✓" : "Add to Bag"}
                  </button>

                  {/* Added to Bag Instant Confirmation Notice */}
                  {addedToCart && (
                    <div className="flex items-center justify-between p-3.5 bg-surface border border-brand-accent/50 text-xs font-sans text-brand-primary animate-fadeIn shadow-sm">
                      <div className="flex items-center space-x-2">
                        <span className="text-brand-accent font-bold">✓</span>
                        <span>Added to your shopping bag</span>
                      </div>
                      <Link
                        href="/cart"
                        className="font-medium text-brand-accent hover:text-brand-primary tracking-wider uppercase text-[11px] underline underline-offset-2"
                      >
                        View Bag →
                      </Link>
                    </div>
                  )}
                </>
              ) : (
                /* Unavailable or already at the purchase limit */
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled
                    className="w-full min-h-[48px] py-4 px-6 text-xs tracking-[0.22em] uppercase font-sans font-medium bg-canvas-subtle text-text-muted border border-border-subtle cursor-not-allowed select-none opacity-80"
                  >
                    {message}
                  </button>
                  <p className="text-[11px] text-text-muted text-center font-sans">
                    {inBag > 0 ? <Link href="/cart" className="underline">View your bag</Link> : "Please check back later."}
                  </p>
                </div>
              )}
            </div>

            {/* Brand Assurance Badges */}
            <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-6 border-t border-border-subtle/60 text-center">
              <div className="space-y-1">
                <span className="block text-[9px] sm:text-[10px] tracking-[0.16em] uppercase font-sans font-medium text-brand-primary text-balance break-words">
                  Mindful Ritual
                </span>
                <span className="block text-[9px] sm:text-[10px] text-text-muted font-sans text-balance break-words">
                  Considered formulation
                </span>
              </div>
              <div className="space-y-1 border-x border-border-subtle/60 px-1">
                <span className="block text-[9px] sm:text-[10px] tracking-[0.16em] uppercase font-sans font-medium text-brand-primary text-balance break-words">
                  Original Quality
                </span>
                <span className="block text-[9px] sm:text-[10px] text-text-muted font-sans text-balance break-words">
                  The Origin standard
                </span>
              </div>
              <div className="space-y-1">
                <span className="block text-[9px] sm:text-[10px] tracking-[0.16em] uppercase font-sans font-medium text-brand-primary text-balance break-words">
                  Everyday Glow
                </span>
                <span className="block text-[9px] sm:text-[10px] text-text-muted font-sans text-balance break-words">
                  Made for you
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products Section */}
        {relatedProducts.length > 0 && (
          <section
            aria-labelledby="related-essentials-heading"
            className="pt-10 sm:pt-16 border-t border-border-subtle/80 space-y-6 sm:space-y-8"
          >
            <div className="text-center space-y-2">
              <span className="text-[11px] tracking-[0.25em] text-brand-accent uppercase font-sans font-medium block">
                Harmonious Pairings
              </span>
              <h2
                id="related-essentials-heading"
                className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal text-brand-primary"
              >
                Complementary Essentials
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {relatedProducts.map((related) => (
                <ProductCard key={related.id} product={related} layout="grid" />
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}

"use client";

import { useState } from "react";
import { ProductImage, ProductPrice } from "@/components/ProductOffer";
import Link from "next/link";
import { useCart } from "@/context/CartContext";

export function CartView() {
  const {
    cartDetails,
    totalCount,
    formattedSubtotal,
    isLoaded,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const [checkoutNotice, setCheckoutNotice] = useState(false);

  // 1. Initial hydration skeleton
  if (!isLoaded) {
    return (
      <div className="w-full bg-canvas py-12 sm:py-16 px-4 sm:px-6 lg:px-12 animate-pulse">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="h-6 w-32 bg-border-subtle/80" />
          <div className="h-10 w-64 bg-border-subtle" />
          <div className="h-64 bg-surface-tint/70 border border-border-subtle" />
        </div>
      </div>
    );
  }

  // 2. Empty Cart State
  if (cartDetails.length === 0) {
    return (
      <section className="w-full bg-canvas py-16 sm:py-24 px-4 sm:px-6 lg:px-12">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-full bg-surface-tint border border-border flex items-center justify-center text-brand-accent mb-4">
            <svg
              className="w-7 h-7"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25c-.67 0-1.19-.578-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.12 1.007z"
              />
            </svg>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-brand-primary tracking-tight">
            Your Bag is Empty
          </h1>

          <p className="font-serif italic text-base sm:text-lg text-text-secondary font-light">
            A considered pause before your ritual begins.
          </p>

          <p className="text-sm sm:text-base text-text-secondary max-w-md mx-auto leading-relaxed font-sans">
            You haven&apos;t added any essentials to your shopping bag yet. Explore our launch collection of everyday skincare essentials.
          </p>

          <div className="pt-4">
            <Link
              href="/products"
              className="inline-flex items-center justify-center min-h-[44px] bg-brand-primary text-canvas hover:bg-brand-primary-hover px-8 py-3.5 text-xs tracking-[0.24em] font-medium uppercase transition-all duration-200 shadow-sm"
            >
              Explore the Collection
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // 3. Populated Cart View
  return (
    <section className="w-full bg-canvas py-8 sm:py-16 px-3 sm:px-6 lg:px-12">
      <div className="max-w-7xl mx-auto space-y-8 sm:space-y-12">
        {/* Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumbs"
          className="flex items-center space-x-2 text-xs tracking-[0.2em] uppercase font-sans text-text-muted"
        >
          <Link
            href="/"
            className="hover:text-brand-accent transition-colors duration-200"
          >
            Home
          </Link>
          <span className="text-border">/</span>
          <span className="text-brand-primary font-medium">Shopping Bag</span>
        </nav>

        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between border-b border-border-subtle/80 pb-6 gap-3">
          <div>
            <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-normal text-brand-primary tracking-tight">
              Your Shopping Bag
            </h1>
            <p className="font-serif italic text-xs sm:text-base text-text-secondary font-light mt-1">
              Thoughtfully curated for your everyday glow.
            </p>
          </div>
          <span className="text-xs tracking-wider uppercase font-sans text-text-muted">
            {totalCount} {totalCount === 1 ? "Essential" : "Essentials"}
          </span>
        </div>

        {/* Two-Column Grid: Items & Order Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
          {/* Left Column: Cart Items List */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            <div className="divide-y divide-border-subtle/80 border-t border-b border-border-subtle/80">
              {cartDetails.map(({ product, quantity, lineTotal }) => (
                <div
                  key={product.id}
                  className="py-5 sm:py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6"
                >
                  {/* Thumbnail & Product Details */}
                  <div className="flex items-center space-x-4 sm:space-x-5 flex-1 min-w-0 w-full sm:w-auto">
                    {/* Thumbnail Image */}
                    <Link
                      href={`/products/${product.slug}`}
                      className="relative w-16 h-16 sm:w-24 sm:h-24 bg-[#F2EDE4]/60 border border-border-subtle flex-shrink-0 flex items-center justify-center p-2 group overflow-hidden"
                      aria-label={`View ${product.name}`}
                    >
                      <ProductImage product={product}
                        fill
                        sizes="96px"
                        className="object-contain object-center transition-transform duration-300 group-hover:scale-105"
                      />
                    </Link>

                    {/* Metadata */}
                    <div className="space-y-1 min-w-0 flex-1">
                      <span className="text-[9px] tracking-[0.25em] text-text-muted uppercase font-sans block">
                        {product.category}
                      </span>
                      <h2 className="font-serif text-sm sm:text-lg text-brand-primary font-normal leading-snug truncate">
                        <Link
                          href={`/products/${product.slug}`}
                          className="hover:text-brand-accent transition-colors"
                        >
                          {product.name}
                        </Link>
                      </h2>
                      {product.volume && (
                        <p className="text-[10px] sm:text-[11px] text-text-muted font-sans">
                          {product.volume}
                        </p>
                      )}
                      <p className="text-xs text-text-secondary font-sans font-medium">
                        Unit: <ProductPrice product={product} />
                      </p>
                      {quantity >= product.maxQuantity && (
                        <p className="text-xs text-text-secondary">Limit of 10 per order</p>
                      )}
                    </div>
                  </div>

                  {/* Quantity Controls & Line Total */}
                  <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto space-x-4 sm:space-x-6 pt-2 sm:pt-0 border-t sm:border-t-0 border-border-subtle/40">
                    {/* Quantity Selector */}
                    <div className="inline-flex items-center border border-border bg-surface">
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.id, Math.max(1, quantity - 1))}
                        disabled={quantity <= 1}
                        className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-brand-primary hover:bg-canvas-subtle transition-colors text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-30 disabled:cursor-not-allowed"
                        aria-label={`Decrease quantity of ${product.name}`}
                      >
                        –
                      </button>
                      <span className="w-8 sm:w-9 text-center text-xs font-sans font-medium text-brand-primary">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.id, quantity + 1)}
                        disabled={quantity >= product.maxQuantity}
                        className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-brand-primary hover:bg-canvas-subtle transition-colors text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-30 disabled:cursor-not-allowed"
                        aria-label={`Increase quantity of ${product.name}`}
                      >
                        +
                      </button>
                    </div>

                    {/* Line Total */}
                    <div className="text-right min-w-[80px] sm:min-w-[90px]">
                      <span className="font-serif text-base sm:text-lg text-brand-primary font-normal block">
                        Rs. {lineTotal.toLocaleString("en-PK")}
                      </span>
                    </div>

                    {/* Remove Action Button */}
                    <button
                      type="button"
                      onClick={() => removeItem(product.id)}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-text-muted hover:text-red-700 hover:bg-canvas-subtle transition-colors p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                      aria-label={`Remove ${product.name} from cart`}
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Clear Cart / Continue Shopping Row */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <Link
                href="/products"
                className="text-xs tracking-[0.2em] uppercase font-sans text-brand-primary hover:text-brand-accent transition-colors py-2 text-center"
              >
                ← Continue Shopping
              </Link>
              <button
                type="button"
                onClick={clearCart}
                className="text-xs tracking-[0.2em] uppercase font-sans text-text-muted hover:text-red-700 transition-colors py-2"
              >
                Clear Bag
              </button>
            </div>
          </div>

          {/* Right Column: Order Summary Card */}
          <div className="lg:col-span-5 xl:col-span-4 bg-surface-tint border border-border-subtle p-5 sm:p-8 space-y-6 lg:sticky lg:top-28 shadow-[0_4px_16px_rgba(42,45,37,0.03)]">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-brand-primary tracking-tight border-b border-border-subtle pb-4">
              Order Summary
            </h2>

            <div className="space-y-4 text-sm font-sans">
              <div className="flex justify-between text-text-secondary">
                <span>Subtotal ({totalCount} items)</span>
                <span className="font-medium text-brand-primary font-serif text-base">
                  {formattedSubtotal}
                </span>
              </div>

              <div className="flex justify-between items-baseline text-text-secondary border-t border-border-subtle/60 pt-3">
                <div>
                  <span className="block">Shipping</span>
                  <span className="text-[11px] text-text-muted">
                    Nationwide standard delivery
                  </span>
                </div>
                <span className="text-xs uppercase font-medium text-brand-accent tracking-wider">
                  Complimentary
                </span>
              </div>

              <div className="flex justify-between items-baseline border-t border-border pt-4 text-brand-primary">
                <div>
                  <span className="font-serif text-base sm:text-lg font-medium">Estimated Total</span>
                  <span className="block text-[11px] text-text-muted font-sans">
                    Includes all local taxes
                  </span>
                </div>
                <span className="font-serif text-xl sm:text-2xl font-medium text-brand-primary">
                  {formattedSubtotal}
                </span>
              </div>
            </div>

            {/* Checkout Action Button */}
            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={() => setCheckoutNotice(true)}
                className="w-full min-h-[48px] py-4 px-6 bg-brand-primary text-canvas hover:bg-brand-primary-hover text-xs tracking-[0.22em] font-medium uppercase font-sans transition-all duration-200 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                Proceed to Checkout
              </button>

              {checkoutNotice && (
                <div className="p-3 bg-canvas border border-brand-accent/40 text-xs text-text-secondary text-center leading-relaxed font-sans space-y-1">
                  <p className="font-medium text-brand-primary">Launch Preview Notice</p>
                  <p>
                    Online payment processing will be unlocked at official public launch.
                  </p>
                </div>
              )}
            </div>

            {/* Brand Commitments */}
            <div className="border-t border-border-subtle/80 pt-4 space-y-2 text-[11px] text-text-muted font-sans">
              <p className="flex items-center space-x-2">
                <span className="text-brand-accent">✓</span>
                <span>Authentic The Origin formulation guarantee</span>
              </p>
              <p className="flex items-center space-x-2">
                <span className="text-brand-accent">✓</span>
                <span>Mindfully packaged with sustainable materials</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

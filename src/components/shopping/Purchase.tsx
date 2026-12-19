"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/types";
import { ProductPrice } from "../ProductOffer";
import { bagError, usePurchase } from "./usePurchase";

export function Purchase({ product }: { product: Product }) {
  const [requested, setQuantity] = useState(1);
  const { purchase, feedback, label, disabled, remaining, inBag, totalCount } = usePurchase(product);
  const quantity = Math.max(1, Math.min(requested, remaining));
  const controls = useRef<HTMLDivElement>(null);
  const [sticky, setSticky] = useState(false);

  useEffect(() => {
    const area = controls.current!;
    const main = area.closest("main")!;
    const footer = main.parentElement?.querySelector("footer");
    const related = main.querySelectorAll(".related-products button");
    const media = matchMedia("(max-width: 759px)");
    const headerHeight = 67;
    const obstructions = new Set<Element>();
    let passed = false;
    function update() {
      setSticky(media.matches && passed && obstructions.size === 0);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === area) passed = entry.boundingClientRect.bottom <= headerHeight;
          else if (entry.isIntersecting) obstructions.add(entry.target);
          else obstructions.delete(entry.target);
        }
        update();
      },
      { rootMargin: "-67px 0px 0px" },
    );
    observer.observe(area);
    related.forEach((button) => observer.observe(button));
    if (footer) observer.observe(footer);
    media.addEventListener("change", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);

  const action = (
    <button
      type="button"
      className="shop-action"
      disabled={disabled}
      data-added={feedback === "added"}
      onClick={() => purchase(quantity)}
    >
      {label}
    </button>
  );
  return (
    <>
      <div className="purchase-controls" ref={controls}>
        <div className="purchase-row">
          {remaining > 0 && product.status === "available" && (
            <div className="quantity" role="group" aria-label="Quantity">
              <button
                type="button"
                disabled={disabled || quantity <= 1}
                onClick={() => setQuantity(quantity - 1)}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <output aria-label="Selected quantity">{quantity}</output>
              <button
                type="button"
                disabled={disabled || quantity >= remaining}
                onClick={() => setQuantity(quantity + 1)}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          )}
          {action}
        </div>
        {product.status === "available" && remaining > 0 && (
          <button
            type="button"
            className="shop-action buy-now"
            aria-describedby={totalCount ? "bag-note" : undefined}
            disabled={disabled}
            onClick={() => purchase(quantity, true)}
          >
            {feedback === "checkout" ? "Opening checkout…" : "Buy Now"}
          </button>
        )}
        <div className="purchase-note" role="status">
          {feedback === "error" ? (
            bagError
          ) : feedback === "added" ? (
            "Added to your shopping bag. "
          ) : remaining > 0 && totalCount > 0 && product.status === "available" ? (
            <span id="bag-note">Buy Now includes the items already in your bag. </span>
          ) : null}
          {!!inBag && <Link href="/cart">View Bag</Link>}
        </div>
      </div>
      {sticky && (
        <div className="mobile-purchase" role="region" aria-label="Quick purchase">
          <div>
            <span className="mobile-product-name">{product.name}</span>
            <ProductPrice product={product} />
            {quantity > 1 && <small> × {quantity}</small>}
          </div>
          {action}
          {feedback === "error" && <p role="alert">{bagError}</p>}
        </div>
      )}
    </>
  );
}

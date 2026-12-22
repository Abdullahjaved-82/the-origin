"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cartEvent } from "@/lib/analytics";
import { useCart } from "@/context/CartContext";
import { EmptyBag, Thumbnail, Totals, rupees } from "./orders/OrderParts";
import { BagNotice } from "./orders/BagNotice";

export function CartView() {
  const { cartDetails, totalCount, subtotal, isLoaded, updateQuantity, removeItem, clearCart } =
    useCart();
  const dialog = useRef<HTMLDialogElement>(null);
  const [announcement, announce] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (isLoaded) cartEvent("view_cart", cartDetails);
  }, [isLoaded, cartDetails]);

  if (!isLoaded)
    return (
      <div className="bag-layout order-loading" role="status">
        <span className="sr-only">Loading shopping bag…</span>
        <div />
        <div />
      </div>
    );
  const savings = cartDetails.reduce(
    (sum, { product, quantity, unitPrice }) =>
      sum +
      (product.originalPrice === null
        ? 0
        : Math.round(product.originalPrice * 100) - Math.round(unitPrice * 100)) *
        quantity,
    0,
  );
  function remove(id?: string) {
    const change = () => {
      if (id) removeItem(id);
      else clearCart(cartDetails);
      announce(id ? "Item removed." : "Bag cleared.");
      requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    };
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      document.startViewTransition(change);
    else change();
  }
  return (
    <>
      <BagNotice />
      <p role="status" className="sr-only">
        {announcement} {totalCount} {totalCount === 1 ? "item" : "items"} in your bag. Subtotal{" "}
        {rupees(subtotal)}.
      </p>
      {!cartDetails.length ? (
        <EmptyBag />
      ) : (
        <>
          <div className="bag-heading">
            <h1 ref={heading} tabIndex={-1}>
              Shopping Bag
            </h1>
            <span>
              {totalCount} {totalCount === 1 ? "item" : "items"}
            </span>
          </div>
          <div className="bag-layout">
            <section aria-label="Bag items">
              <ul>
                {cartDetails.map(({ product, quantity, lineTotal, unitPrice }) => {
                  const href = "/products/" + product.slug;
                  return (
                    <li className="bag-row" key={product.id}>
                      <Link className="bag-image" href={href} aria-label={"View " + product.name}>
                        <Thumbnail product={product} slug={product.slug} large />
                      </Link>
                      <div className="bag-description">
                        <h2>
                          <Link href={href}>{product.name}</Link>
                        </h2>
                        {product.volume && <p>{product.volume}</p>}
                        {(quantity > 1 || product.originalPrice !== null) && (
                          <p className="unit-price">
                            {rupees(unitPrice)}{" "}
                            {product.originalPrice !== null && (
                              <del>{rupees(product.originalPrice)}</del>
                            )}{" "}
                            each
                          </p>
                        )}
                      </div>
                      <div
                        className="bag-stepper"
                        role="group"
                        aria-label={"Quantity for " + product.name}
                      >
                        <button
                          disabled={quantity <= 1}
                          aria-label={"Decrease quantity of " + product.name}
                          onClick={() => updateQuantity(product.id, quantity - 1)}
                        >
                          −
                        </button>
                        <output key={quantity}>{quantity}</output>
                        <button
                          disabled={quantity >= product.maxQuantity}
                          aria-label={"Increase quantity of " + product.name}
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                        >
                          +
                        </button>
                      </div>
                      <strong className="bag-total">{rupees(lineTotal)}</strong>
                      <button
                        className="bag-remove text-action"
                        aria-label={"Remove " + product.name + " from bag"}
                        onClick={() => remove(product.id)}
                      >
                        Remove
                      </button>
                      {quantity === product.maxQuantity && (
                        <p className="bag-limit">Limit of 10 per order</p>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="bag-links">
                <Link className="text-action" href="/products">
                  Continue Shopping
                </Link>
                <button className="text-action" onClick={() => dialog.current?.showModal()}>
                  Clear Bag
                </button>
              </div>
              <dialog
                ref={dialog}
                className="bag-dialog"
                aria-labelledby="clear-title"
                aria-describedby="clear-description"
              >
                <h2 id="clear-title">Clear your bag?</h2>
                <p id="clear-description">This will remove all items from your shopping bag.</p>
                <form method="dialog">
                  <button className="text-action">Keep items</button>
                  <button
                    className="shop-action"
                    type="button"
                    onClick={() => {
                      dialog.current?.close();
                      remove();
                    }}
                  >
                    Clear Bag
                  </button>
                </form>
              </dialog>
            </section>
            <aside className="order-paper bag-summary" aria-label="Order summary">
              <h2>Order summary</h2>
              <Totals order={{ subtotal: subtotal.toFixed(2), discount: (savings / 100).toFixed(2) }} />
              <Link href="/checkout" className="shop-action">
                Proceed to Checkout <span aria-hidden>→</span>
              </Link>
            </aside>
          </div>
        </>
      )}
    </>
  );
}

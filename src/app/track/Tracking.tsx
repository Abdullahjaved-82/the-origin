"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckoutError, checkoutRequest } from "@/lib/checkout";
import type { Receipt, Status } from "@/lib/orders";
import { OrderSummary } from "@/components/orders/OrderParts";
import { OrderTimeline } from "./OrderTimeline";

const statusText: Record<Status, string> = {
  pending: "Pending confirmation",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};
const paymentText = { unpaid: "Unpaid", collected: "Cash collected", refunded: "Refunded" };

function CopyButton({ reference }: { reference?: string }) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  useEffect(() => {
    if (!result) return;
    const timeout = setTimeout(() => setResult(null), result === "copied" ? 2500 : 6500);
    return () => clearTimeout(timeout);
  }, [result]);
  async function copy() {
    try {
      const value = reference ?? location.origin + "/track" + location.hash;
      await navigator.clipboard.writeText(value);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }
  return (
    <div className="copy-control">
      <button
        className={reference ? "copy-number" : "shop-action"}
        type="button"
        aria-label={reference ? "Copy order number" : undefined}
        onClick={copy}
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="none"
          aria-hidden
        >
          {result === "copied" ? (
            <path d="m4 12 5 5L20 6" />
          ) : (
            <>
              <rect x="8" y="8" width="12" height="13" rx="1.5" />
              <path d="M15 5V3H3v13h2" />
            </>
          )}
        </svg>
        {!reference && (result === "copied" ? "Link copied" : "Copy Tracking Link")}
      </button>
      <span
        role="status"
        className={result === "failed" ? "copy-help" : reference ? "copy-feedback" : "sr-only"}
      >
        {result === "copied"
          ? reference
            ? "Copied"
            : "Link copied."
          : result === "failed"
            ? reference
              ? "Select and copy the order number."
              : "Copy the full address from your browser instead."
            : ""}
      </span>
    </div>
  );
}

export function Tracking() {
  const [order, setOrder] = useState<Receipt>();
  const [fresh, setFresh] = useState(false);
  const [error, setError] = useState<"link" | "network" | "server">();
  const [refresh, setRefresh] = useState(0);
  const [updating, setUpdating] = useState(false);
  const firstLoad = useRef(true);

  function retry() {
    setUpdating(true);
    setError(undefined);
    setRefresh((n) => n + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    const token = location.hash.slice(1);
    const changed = () => location.reload();
    window.addEventListener("hashchange", changed);
    async function load() {
      try {
        if (!/^[a-f0-9]{64}$/.test(token)) {
          setError("link");
          return;
        }
        const receipt = await checkoutRequest<Receipt>("/track", { token }, controller.signal);
        if (controller.signal.aborted) return;
        if (firstLoad.current) {
          firstLoad.current = false;
          try {
            const reference = sessionStorage.getItem("origin.justPlaced");
            sessionStorage.removeItem("origin.justPlaced");
            setFresh(reference === receipt.reference && receipt.status === "pending");
          } catch {
            // A private tracking link also works with storage disabled.
          }
        } else setFresh(false);
        setOrder(receipt);
      } catch (e) {
        if (controller.signal.aborted) return;
        if (e instanceof CheckoutError && e.code === "NOT_FOUND") {
          setOrder(undefined);
          setError("link");
        } else setError(e instanceof CheckoutError ? "server" : "network");
      } finally {
        if (!controller.signal.aborted) setUpdating(false);
      }
    }
    void load();
    return () => {
      controller.abort();
      window.removeEventListener("hashchange", changed);
    };
  }, [refresh]);

  if (!order) {
    if (!error)
      return (
        <div className="track-loading" role="status">
          <p>Finding your order…</p>
          <div />
          <div />
        </div>
      );
    return (
      <section className="track-failure">
        <h1>{error === "link" ? "Order link unavailable" : "We couldn’t load your order"}</h1>
        <p role="alert">
          {error === "link"
            ? "Open the complete private link you saved after checkout."
            : error === "network"
              ? "Check your connection and try again."
              : "Order tracking is temporarily unavailable. Please try again."}
        </p>
        {error !== "link" && (
          <button className="shop-action" onClick={retry}>
            Try again
          </button>
        )}
        <Link href="/products" className="text-action">
          Continue Shopping
        </Link>
      </section>
    );
  }

  return (
    <>
      <header className="receipt-heading">
        {fresh && (
          <svg
            className="receipt-check"
            viewBox="0 0 64 64"
            width="66"
            height="66"
            fill="none"
            aria-hidden
          >
            <circle cx="32" cy="32" r="31" fill="#e4ebdc" />
            <path
              d="m18 32 10 10 19-21"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
            />
          </svg>
        )}
        <h1>{fresh ? "Thank you for your order." : "Track your order"}</h1>
        {fresh && <p>We’ve received your order. You can follow its progress below.</p>}
        <div className="order-reference">
          Order <strong>{order.reference}</strong>
          <CopyButton reference={order.reference} />
        </div>
      </header>
      <section className="progress-section" aria-label="Order status">
        <div className="progress-top">
          <h2 aria-live="polite">{statusText[order.status]}</h2>
          <button type="button" className="text-action" disabled={updating} onClick={retry}>
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden
              fill="none"
            >
              <path d="M20 4v6h-6m6 0a8.5 8.5 0 1 0 0 5" />
            </svg>
            {updating ? "Refreshing…" : "Refresh Status"}
          </button>
        </div>
        <span role="status" className="sr-only">
          {!updating && refresh > 0 && !error ? "Order status updated." : ""}
        </span>
        {error && (
          <p role="alert">Couldn’t refresh. Showing the last available status. Please try again.</p>
        )}
        <OrderTimeline order={order} />
      </section>
      <div className="receipt-layout">
        <section className="order-paper">
          <h2>Order summary</h2>
          <OrderSummary order={order} />
        </section>
        <section className="receipt-actions">
          <h2>Payment</h2>
          <dl className="order-totals">
            <div>
              <dt>Method</dt>
              <dd>Cash on Delivery</dd>
            </div>
            <div>
              <dt>Payment status</dt>
              <dd>{paymentText[order.paymentStatus]}</dd>
            </div>
          </dl>
          <div className="private-link">
            <h2>Save your tracking link</h2>
            <p>Keep this link private. Anyone with it can view your order details.</p>
            <CopyButton />
            <Link className="text-action" href="/products">
              Continue Shopping
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

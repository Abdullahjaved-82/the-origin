"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckoutError, checkoutRequest } from "@/lib/checkout";
import { buttonClass, eyebrow, type Receipt } from "@/lib/orders";
import { OrderHistory, OrderSummary } from "@/components/OrderSummary";

export function Tracking() {
  const [order, setOrder] = useState<Receipt>();
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const token = location.hash.slice(1);
    const changed = () => location.reload();
    window.addEventListener("hashchange", changed);
    async function load() {
      if (!/^[a-f0-9]{64}$/.test(token)) {
        setMessage("Open the complete private link you saved when placing your order.");
        return;
      }
      try {
        const receipt = await checkoutRequest<Receipt>("/track", { token }, controller.signal);
        if (!controller.signal.aborted) setOrder(receipt);
      } catch (e) {
        if (!controller.signal.aborted)
          setMessage(
            e instanceof CheckoutError
              ? e.message
              : "Unable to load your order. Check your connection and try again.",
          );
      }
    }
    void load();
    return () => {
      controller.abort();
      window.removeEventListener("hashchange", changed);
    };
  }, [refresh]);

  if (!order)
    return message ? (
      <div className="mt-12 space-y-5">
        <p role="alert">{message}</p>
        <button
          className={buttonClass}
          onClick={() => {
            setMessage("");
            setRefresh((n) => n + 1);
          }}
        >
          Try again
        </button>
      </div>
    ) : (
      <p role="status" className="mt-12">
        Finding your order…
      </p>
    );

  return (
    <>
      <header className="my-9 border-y border-border py-8">
        <p className={eyebrow}>Order {order.reference}</p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">
          {order.status === "pending"
            ? "Thank you. We’ve received your order."
            : "Your order is " + order.status + "."}
        </h1>
        <p className="mt-4 text-sm capitalize">
          {order.status} · Cash on Delivery · {order.paymentStatus}
        </p>
      </header>
      <div className="grid items-start gap-10 md:grid-cols-2">
        <div className="border border-border-subtle bg-canvas-subtle p-5 sm:p-8">
          <OrderSummary order={order} />
        </div>
        <div className="space-y-9">
          <OrderHistory order={order} />
          <section className="space-y-4 border-t border-border pt-6 text-sm leading-6">
            <h2 className="font-serif text-2xl">Track this order</h2>
            <p>
              Save this private link for updates. Anyone with the link can see the items, total and
              status.
            </p>
            <button
              className={buttonClass}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.href);
                  setCopied("Link copied.");
                } catch {
                  setCopied("Copy the full address from your browser instead.");
                }
              }}
            >
              Copy tracking link
            </button>
            <p role="status">{copied}</p>
            <button className="mr-6 cursor-pointer underline" onClick={() => location.reload()}>
              Refresh status
            </button>
            <Link href="/products" className="underline">
              Continue shopping
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}

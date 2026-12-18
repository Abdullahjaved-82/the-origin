import type { ReactNode } from "react";
import { orderDate, pkr, type Breakdown, type Receipt } from "@/lib/orders";

export function OrderSummary({ order, images }: { order: Breakdown; images?: Map<string, ReactNode> }) {
  return (
    <section aria-label="Order summary" className="min-w-0 text-sm">
      <h2 className="font-serif text-3xl">Order summary</h2>
      <ul className="my-5 divide-y divide-border border-y border-border">
        {order.items.map((item) => (
          <li key={item.slug} className="flex flex-wrap items-center gap-3 py-4">
            {images?.get(item.slug)}
            <div className="min-w-28 flex-1 wrap-anywhere">
              <h3 className="font-serif text-xl leading-tight">{item.name}</h3>
              <p className="mt-1 text-xs leading-5 text-text-secondary">
                {item.quantity} ×{" "}
                {Number(item.listPrice) > Number(item.unitPrice) && <del>{pkr(item.listPrice)} </del>}
                {pkr(item.unitPrice)}
              </p>
            </div>
            <span className="tabular-nums">{pkr(item.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-3 tabular-nums">
        <div className="flex flex-wrap justify-between gap-1 text-brand-accent">
          <dt>Discount included</dt>
          <dd>{pkr(order.discount)}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-1">
          <dt>Subtotal after discounts</dt>
          <dd>{pkr(order.subtotal)}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-1">
          <dt>Delivery</dt>
          <dd>{pkr(order.delivery)}</dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-1 border-t border-border pt-4">
          <dt className="font-serif text-2xl">Grand total</dt>
          <dd className="text-lg font-medium">{pkr(order.total)}</dd>
        </div>
      </dl>
    </section>
  );
}

export function OrderHistory({ order }: { order: Receipt }) {
  return (
    <section>
      <h2 className="font-serif text-3xl">Order history</h2>
      <ol className="mt-5 ml-1 border-l border-brand-accent-light">
        {order.history.map((entry, index) => (
          <li key={index} className="relative pb-6 pl-5 text-sm last:pb-0">
            <span
              aria-hidden
              className="absolute top-1 -left-[5px] size-[9px] rounded-full bg-brand-accent"
            />
            {entry.event}
            <time className="mt-1 block text-xs text-text-secondary" dateTime={entry.at}>
              {orderDate(entry.at)} PKT
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}

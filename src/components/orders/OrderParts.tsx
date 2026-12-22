import Link from "next/link";
import Image from "next/image";
import { Logo } from "../Logo";
import { ProductImage } from "../ProductOffer";
import { productMedia } from "@/data/products";
import type { Breakdown } from "@/lib/orders";
import type { Product } from "@/types";

// Preserve decimal strings from the quote and the historical order snapshot.
export function rupees(amount: number | string) {
  const [whole, fraction] = (typeof amount === "number" ? amount.toFixed(2) : amount).split(".");
  return (
    "Rs. " +
    BigInt(whole).toLocaleString("en-PK") +
    (Number(fraction) ? "." + fraction.padEnd(2, "0") : "")
  );
}

export function OrderHeader({ checkout = false }: { checkout?: boolean }) {
  return (
    <header className="order-mast">
      <div>
        {checkout && (
          <Link className="back-bag" href="/cart" aria-label="Return to Shopping Bag">
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden
            >
              <path d="M21 12H3m7-7-7 7 7 7" />
            </svg>
            <span>Shopping Bag</span>
          </Link>
        )}
        <Logo size="lg" orientation="horizontal" showTagline={false} />
      </div>
    </header>
  );
}

export function EmptyBag() {
  return (
    <section className="empty-bag">
      <svg
        width="105"
        height="106"
        viewBox="0 0 110 110"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
        aria-hidden
      >
        <path fill="#eceee4" d="M23 32h60l6 62H17z" />
        <path d="M83 32h5l9 60-8 2M39 41V24a14 14 0 0 1 28 0v17M37 41h4m24 0h4" />
        <path d="M47 81q8-13 12-26m-8 18q-12-4-10-17 12 6 10 17Zm4-9q-2-15 12-17-2 12-12 17Zm-4 11q9-13 20-9-7 11-20 9Z" />
      </svg>
      <h1>Your bag is empty</h1>
      <p>Find something for your daily ritual.</p>
      <Link href="/products" className="shop-action">
        Explore the Collection
      </Link>
    </section>
  );
}

export function Thumbnail({
  product,
  slug,
  large = false,
}: {
  product?: Product;
  slug: string;
  large?: boolean;
}) {
  // Receipts have no image URL. Only use an existing local photo, never a catalogue lookup.
  const media = productMedia.get(slug);
  if (!product && !media?.launch) return null;
  return (
    <span className="order-photo">
      {product ? (
        <ProductImage
          product={product}
          fill
          sizes={large ? "(max-width: 600px) 100px, 146px" : "76px"}
          className={product.image.src.startsWith("/images/home/") ? "object-cover" : "object-contain"}
        />
      ) : (
        <Image fill src={media!.src} sizes="76px" alt="" className="object-cover" />
      )}
    </span>
  );
}

type Amounts = Pick<Breakdown, "subtotal" | "discount"> &
  Partial<Pick<Breakdown, "delivery" | "total">>;
export function Totals({ order }: { order: Amounts }) {
  return (
    <dl className="order-totals">
      <div>
        <dt>Subtotal</dt>
        <dd>{rupees(order.subtotal)}</dd>
      </div>
      {Number(order.discount) > 0 && (
        <div className="savings">
          <dt>Savings included</dt>
          <dd>{rupees(order.discount)}</dd>
        </div>
      )}
      <div>
        <dt>Delivery</dt>
        <dd>{order.delivery === undefined ? "Calculated at checkout" : rupees(order.delivery)}</dd>
      </div>
      {order.total !== undefined && (
        <div className="grand-total">
          <dt>Grand total</dt>
          <dd>{rupees(order.total)}</dd>
        </div>
      )}
    </dl>
  );
}

export function OrderSummary({ order, products }: { order: Breakdown; products?: Product[] }) {
  return (
    <>
      <ul className="order-lines">
        {order.items.map((item) => (
          <li key={item.slug}>
            <Thumbnail slug={item.slug} product={products?.find((p) => p.slug === item.slug)} />
            <div>
              <h3>{item.name}</h3>
              <p>
                {item.quantity} × {rupees(item.unitPrice)}{" "}
                {Number(item.listPrice) > Number(item.unitPrice) && <del>{rupees(item.listPrice)}</del>}
              </p>
            </div>
            <strong>{rupees(item.lineTotal)}</strong>
          </li>
        ))}
      </ul>
      <Totals order={order} />
    </>
  );
}

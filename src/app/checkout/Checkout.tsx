"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { OrderSummary } from "@/components/OrderSummary";
import { ProductImage } from "@/components/ProductOffer";
import { useCart } from "@/context/CartContext";
import { CheckoutError, checkoutRequest } from "@/lib/checkout";
import { buttonClass, eyebrow, fieldClass, type Breakdown, type Receipt } from "@/lib/orders";

const regions = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu and Kashmir",
];
const fields = [
  { name: "name", label: "Full name", auto: "name", max: 160, wide: true },
  {
    name: "phone",
    label: "Mobile number",
    auto: "tel",
    type: "tel",
    placeholder: "0300 1234567",
    max: 32,
  },
  { name: "email", label: "Email", type: "email", auto: "email", max: 254, optional: true },
  {
    name: "address_line1",
    label: "Delivery address",
    auto: "address-line1",
    placeholder: "House, street, area or neighbourhood",
    max: 300,
    wide: true,
  },
  {
    name: "address_line2",
    label: "Apartment, floor or landmark",
    auto: "address-line2",
    max: 300,
    wide: true,
    optional: true,
  },
  { name: "city", label: "City", auto: "address-level2", max: 100 },
  { name: "province_or_territory", label: "Province or territory", auto: "address-level1" },
  { name: "postal_code", label: "Postal code", auto: "postal-code", max: 5, optional: true },
  { name: "notes", label: "Order notes", wide: true, optional: true, max: 1000 },
];

type Quote = Breakdown & { revision: string };
type Attempt = { key: string; token: string; bag: string };
const storage = "origin.checkout.v1";

function previous(): Attempt | null {
  const raw = localStorage.getItem(storage);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (
      /^[a-f0-9]{64}$/.test(value?.token) &&
      /^[a-f0-9-]{36}$/.test(value?.key) &&
      typeof value?.bag === "string"
    )
      return value;
  } catch {
    // A malformed storage entry cannot be used to recover an order.
  }
  localStorage.removeItem(storage);
  return null;
}

// Persist only the anonymous attempt and product IDs. Reuse across tabs and
// reloads until the API confirms success or definitively rejects the request.
function claim(bag: string) {
  if (localStorage.getItem("the_origin_cart") !== bag) {
    throw new CheckoutError("Your bag changed. Review the updated items before ordering.", "CONFLICT");
  }
  const existing = previous();
  if (existing) return existing;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const attempt = { token, key: crypto.randomUUID(), bag };
  localStorage.setItem(storage, JSON.stringify(attempt));
  return attempt;
}

function confirmed(attempt: Attempt, clearCart: () => void) {
  try {
    if (localStorage.getItem("the_origin_cart") === attempt.bag) clearCart();
    if (previous()?.key === attempt.key) localStorage.removeItem(storage);
  } finally {
    // Full navigation also discards all pre-purchase Next Router cache entries.
    location.replace("/track#" + attempt.token);
  }
}

export function Checkout() {
  const { items, cartDetails, isLoaded, clearCart } = useCart();
  const bag = JSON.stringify(items);
  const [quote, setQuote] = useState<{ bag: string; data: Quote }>();
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const submitting = useRef(false);
  const active = quote?.bag === bag ? quote.data : undefined;

  useEffect(() => {
    if (!isLoaded || submitting.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      setLoading(true);
      setQuote(undefined);
      try {
        const attempt = previous();
        if (attempt) {
          try {
            await checkoutRequest<Receipt>("/track", { token: attempt.token }, signal);
            if (!signal.aborted) confirmed(attempt, clearCart);
            return;
          } catch (e) {
            if (!(e instanceof CheckoutError && e.code === "NOT_FOUND")) throw e;
          }
        }
        if (bag === "[]") return;
        const data = await checkoutRequest<Quote>("/quote", { items: JSON.parse(bag) }, signal);
        if (!signal.aborted) setQuote({ bag, data });
      } catch (e) {
        if (!signal.aborted)
          setError(
            e instanceof CheckoutError
              ? e.message
              : "We couldn’t check your bag. Check your connection and allow browser storage, then retry.",
          );
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [bag, clearCart, isLoaded, refresh]);

  async function place(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || submitting.current || loading) return;
    const form = event.currentTarget;
    const customer = Object.fromEntries(new FormData(form));
    submitting.current = true;
    setPlacing(true);
    setError("");
    setIssues({});
    try {
      const attempt = navigator.locks
        ? await navigator.locks.request(storage, () => claim(bag))
        : claim(bag);
      const receipt = await checkoutRequest<Receipt>("", {
        key: attempt.key,
        token: attempt.token,
        customer,
        items,
        revision: active.revision,
      });
      if (!receipt.reference) throw new Error();
      confirmed({ ...attempt, bag }, clearCart);
    } catch (e) {
      submitting.current = false;
      setPlacing(false);
      if (e instanceof CheckoutError) {
        setIssues(e.fields);
        setError(e.message);
        if (["PRICE_CHANGED", "CONFLICT", "COD_DISABLED", "ATTEMPT_CONFLICT"].includes(e.code)) {
          setQuote(undefined);
          setRefresh((n) => n + 1);
        }
        const first = form.elements.namedItem(Object.keys(e.fields)[0]);
        // Let React re-enable the fieldset before focusing the invalid field.
        if (first instanceof HTMLElement) requestAnimationFrame(() => first.focus());
      } else {
        setError(
          "We couldn’t confirm the order. Check your connection and retry here. Your order won’t be placed twice.",
        );
      }
    }
  }

  const empty = isLoaded && !loading && !items.length;
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 text-brand-primary sm:px-9 sm:py-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className={eyebrow}>Guest checkout · Pakistan</p>
          <h1 className="mt-2 font-serif text-5xl sm:text-6xl">Checkout</h1>
        </div>
        <Link className="py-2 text-sm underline underline-offset-4" href="/cart">
          Review shopping bag
        </Link>
      </div>
      {empty && !error ? (
        <p>
          Your bag is empty.{" "}
          <Link className="underline" href="/products">
            Explore the collection
          </Link>
        </p>
      ) : (
        <form
          method="post"
          onSubmit={place}
          className="grid items-start gap-9 lg:grid-cols-[1.2fr_1fr] lg:gap-14"
        >
          <fieldset disabled={placing} className="grid min-w-0 gap-5 sm:grid-cols-2">
            <legend className="mb-5 font-serif text-3xl">Delivery details</legend>
            {fields.map((field) => {
              const problem = issues[field.name];
              const props = {
                id: field.name,
                name: field.name,
                className: fieldClass,
                required: !field.optional,
                autoComplete: field.auto,
                "aria-invalid": Boolean(problem),
                "aria-describedby": problem ? field.name + "-error" : undefined,
              };
              return (
                <div key={field.name} className={field.wide ? "sm:col-span-2" : ""}>
                  <label htmlFor={field.name} className="text-sm font-medium">
                    {field.label}
                    {field.optional && (
                      <span className="font-normal text-text-secondary"> (optional)</span>
                    )}
                  </label>
                  {field.name === "province_or_territory" ? (
                    <select {...props} defaultValue="">
                      <option value="" disabled>
                        Select region
                      </option>
                      {regions.map((region) => (
                        <option key={region}>{region}</option>
                      ))}
                    </select>
                  ) : field.name === "notes" ? (
                    <textarea {...props} rows={3} maxLength={field.max} />
                  ) : (
                    <input
                      {...props}
                      maxLength={field.max}
                      type={field.type ?? "text"}
                      placeholder={field.placeholder}
                      inputMode={field.name === "postal_code" ? "numeric" : undefined}
                    />
                  )}
                  {problem && (
                    <p className="mt-1 text-sm text-red-800" id={field.name + "-error"}>
                      {problem}
                    </p>
                  )}
                </div>
              );
            })}
          </fieldset>
          <aside className="min-w-0 space-y-6 border border-border bg-canvas-subtle p-5 sm:p-8 lg:sticky lg:top-24">
            {loading && <p role="status">Checking prices, stock and delivery…</p>}
            {active && (
              <OrderSummary
                order={active}
                images={
                  new Map(
                    cartDetails.map(({ product }) => [
                      product.slug,
                      <div
                        key={product.id}
                        className="relative size-16 border border-border-subtle bg-canvas sm:size-20"
                      >
                        <ProductImage product={product} fill sizes="80px" className="object-contain" />
                      </div>,
                    ]),
                  )
                }
              />
            )}
            <div className="border-y border-border py-5">
              <p className={eyebrow}>Payment method</p>
              <h2 className="mt-2 font-serif text-2xl">Cash on Delivery</h2>
              <p className="mt-1 text-sm text-text-secondary">
                Pay the full amount in cash when your order arrives.
              </p>
            </div>
            {error && (
              <p role="alert" className="text-sm leading-6 text-red-800">
                {error}
              </p>
            )}
            {!loading && !active ? (
              <button
                type="button"
                className={buttonClass + " w-full"}
                onClick={() => {
                  setError("");
                  setRefresh((n) => n + 1);
                }}
              >
                Check again
              </button>
            ) : (
              <button
                type="submit"
                className={buttonClass + " w-full"}
                disabled={!active || placing || loading}
              >
                {placing ? "Placing your order…" : "Place Order"}
              </button>
            )}
          </aside>
        </form>
      )}
    </main>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { EmptyBag, OrderSummary, rupees } from "@/components/orders/OrderParts";
import { BagNotice } from "@/components/orders/BagNotice";
import { useCart } from "@/context/CartContext";
import { CheckoutError, checkoutRequest } from "@/lib/checkout";
import { type Breakdown, type Receipt } from "@/lib/orders";
import { beginCheckout, purchase } from "@/lib/analytics";

const regions = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu and Kashmir",
];
type Field = {
  name: string;
  label: string;
  auto?: string;
  max?: number;
  wide?: boolean;
  optional?: boolean;
  type?: "tel" | "email";
  placeholder?: string;
};
const contactFields: Field[] = [
  { name: "name", label: "Full name", auto: "name", max: 160, wide: true },
  {
    name: "phone",
    label: "Pakistani mobile number",
    auto: "tel",
    type: "tel",
    placeholder: "0300 1234567",
    max: 32,
  },
  { name: "email", label: "Email", type: "email", auto: "email", max: 254, optional: true },
];
const addressFields: Field[] = [
  {
    name: "address_line1",
    label: "Street address",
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
];
const notesField: Field = { name: "notes", label: "Order notes", wide: true, optional: true, max: 1000 };
const fields = [...contactFields, ...addressFields, notesField];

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

function confirmed(attempt: Attempt, clearCart: () => void, reference: string) {
  // Carry only the public reference across the redirect. Tracking consumes this once.
  try {
    sessionStorage.setItem("origin.justPlaced", reference);
  } catch {
    // Optional presentation state must never block a successful checkout.
  }
  try {
    if (localStorage.getItem("the_origin_cart") === attempt.bag) clearCart();
    if (previous()?.key === attempt.key) localStorage.removeItem(storage);
  } finally {
    // Full navigation also discards all pre-purchase Next Router cache entries.
    location.replace("/track#" + attempt.token);
  }
}

function validate(customer: Record<string, FormDataEntryValue>) {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const value = String(customer[field.name] ?? "").trim();
    if (!value && !field.optional)
      errors[field.name] =
        field.name === "province_or_territory"
          ? "Choose a province or territory."
          : "Enter your " + field.label.toLowerCase() + ".";
    else if (
      field.name === "phone" &&
      !/^\+923\d{9}$/.test(value.replace(/[ ()-]/g, "").replace(/^(?:0092|0|92)/, "+92"))
    )
      errors.phone = "Use a Pakistani mobile number such as 0300 1234567.";
    else if (field.name === "postal_code" && value && !/^\d{5}$/.test(value))
      errors.postal_code = "Enter a five-digit postal code.";
    else if (field.name === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
      errors.email = "Enter a valid email address.";
  }
  return errors;
}

function focusIssue(form: HTMLFormElement, errors: Record<string, string>) {
  const field = fields.find((f) => errors[f.name]);
  if (!field) return;
  const input = form.elements.namedItem(field.name);
  if (!(input instanceof HTMLElement)) return;
  const details = input.closest("details");
  if (details) details.open = true;
  requestAnimationFrame(() => {
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: "center", behavior: "instant" });
  });
}

export function Checkout() {
  const { items, products, cartDetails, isLoaded, clearCart } = useCart();
  const bag = JSON.stringify(items);
  const [quote, setQuote] = useState<{ bag: string; data: Quote }>();
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const submitting = useRef(false);
  const [expanded, setExpanded] = useState(false);
  const [review, setReview] = useState<"required" | "accepted">();
  const active = quote?.bag === bag ? quote.data : undefined;

  useEffect(() => {
    if (active) beginCheckout(active, products);
  }, [active, products]);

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
            const recovered = await checkoutRequest<Receipt>(
              "/track",
              { token: attempt.token },
              signal,
            );
            if (!signal.aborted) {
              await purchase(recovered, products, true);
              if (signal.aborted) return;
              confirmed(attempt, clearCart, recovered.reference);
            }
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
  }, [bag, products, clearCart, isLoaded, refresh]);

  async function place(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || submitting.current || loading || review === "required") return;
    const form = event.currentTarget;
    const customer = Object.fromEntries(new FormData(form));
    const problems = validate(customer);
    if (Object.keys(problems).length) {
      setIssues(problems);
      setError("");
      focusIssue(form, problems);
      return;
    }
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
      await purchase(receipt, products);
      confirmed({ ...attempt, bag }, clearCart, receipt.reference);
    } catch (e) {
      submitting.current = false;
      setPlacing(false);
      if (e instanceof CheckoutError) {
        setIssues(e.fields);
        setError(e.message);
        if (["PRICE_CHANGED", "CONFLICT", "COD_DISABLED", "ATTEMPT_CONFLICT"].includes(e.code)) {
          if (e.code === "PRICE_CHANGED") {
            setReview("required");
            setExpanded(true);
          }
          setQuote(undefined);
          setRefresh((n) => n + 1);
        }
        focusIssue(form, e.fields);
      } else {
        setError(
          "We couldn’t confirm the order. Check your connection and retry here. Your order won’t be placed twice.",
        );
      }
    }
  }

  function input(field: Field) {
    const problem = issues[field.name];
    const props = {
      id: field.name,
      name: field.name,
      required: !field.optional,
      autoComplete: field.auto ?? "off",
      "aria-invalid": Boolean(problem),
      "aria-describedby": problem ? field.name + "-error" : undefined,
      onChange: () => {
        if (problem) setIssues((current) => ({ ...current, [field.name]: "" }));
      },
    };
    return (
      <div key={field.name} className={"order-field" + (field.wide ? " field-wide" : "")}>
        <label htmlFor={field.name}>
          {field.label}
          {field.optional && <span> (optional)</span>}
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
            type={field.type ?? "text"}
            maxLength={field.max}
            placeholder={field.placeholder}
            inputMode={
              field.name === "postal_code" ? "numeric" : field.name === "phone" ? "tel" : undefined
            }
          />
        )}
        {problem && <p id={field.name + "-error"}>{problem}</p>}
      </div>
    );
  }

  const empty = isLoaded && !loading && !items.length;
  return (
    <main className="order-page checkout-page">
      <BagNotice />
      {empty && !error ? (
        <EmptyBag />
      ) : (
        <>
          <div className="checkout-title">
            <h1>Checkout</h1>
            <ol aria-label="Checkout progress">
              <li>{placing ? "Bag" : <Link href="/cart">Bag</Link>}</li>
              <li aria-current="step">Checkout</li>
              <li>Confirmation</li>
            </ol>
          </div>
          <form className="checkout-layout" method="post" noValidate onSubmit={place}>
            <aside
              id="order-review"
              className="order-paper checkout-summary"
              aria-label="Order summary"
            >
              <h2>Order summary</h2>
              {loading ? (
                <div role="status" className="price-loading">
                  Checking prices and delivery…
                </div>
              ) : active ? (
                <>
                  <button
                    className="summary-toggle"
                    type="button"
                    aria-expanded={expanded}
                    aria-controls="quote-details"
                    onClick={() => setExpanded(!expanded)}
                  >
                    Order summary{" "}
                    <svg
                      aria-hidden
                      width="17"
                      height="17"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      <path d="m4 7 6 6 6-6" />
                    </svg>
                    <strong>{rupees(active.total)}</strong>
                  </button>
                  <div id="quote-details" data-open={expanded}>
                    <div>
                      <OrderSummary order={active} products={cartDetails.map((line) => line.product)} />
                    </div>
                  </div>
                </>
              ) : (
                <p className="quote-unavailable">Your total is unavailable.</p>
              )}
              {!active && !loading && (
                <>
                  <p role="alert" className="checkout-error">
                    {error}
                  </p>
                  <div className="quote-retry">
                    <button
                      type="button"
                      className="shop-action"
                      onClick={() => {
                        setError("");
                        setLoading(true);
                        setRefresh((n) => n + 1);
                      }}
                    >
                      Check again
                    </button>
                    <Link className="text-action" href="/cart">
                      Review bag
                    </Link>
                  </div>
                </>
              )}
            </aside>
            <fieldset disabled={placing} className="checkout-fields">
              <span className="sr-only" role="status">
                {Object.values(issues).some(Boolean) && "Please check the highlighted fields."}
              </span>
              <section aria-labelledby="contact-title">
                <h2 id="contact-title">
                  <span>01</span> Contact information
                </h2>
                <div className="field-grid">{contactFields.map(input)}</div>
              </section>
              <section aria-labelledby="address-title">
                <h2 id="address-title">
                  <span>02</span> Delivery address
                </h2>
                <div className="field-grid">{addressFields.map(input)}</div>
              </section>
              <details className="order-notes">
                <summary>
                  <h2>
                    <span>03</span> Additional information
                  </h2>
                </summary>
                {input(notesField)}
              </details>
              <section aria-labelledby="payment-title">
                <h2 id="payment-title">
                  <span>04</span> Payment method
                </h2>
                {active && !loading ? (
                  <div className="cod-method">
                    <svg
                      width="32"
                      height="32"
                      viewBox="0 0 32 32"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      fill="none"
                      aria-hidden
                    >
                      <rect x="2" y="7" width="26" height="16" rx="1" />
                      <circle cx="15" cy="15" r="4" />
                      <path d="M2 12a5 5 0 0 0 5-5m16 16a5 5 0 0 1 5-5M6 26h25V11" />
                    </svg>
                    <div>
                      <strong>Cash on Delivery</strong>
                      <p>Pay in cash when your order arrives.</p>
                    </div>
                  </div>
                ) : (
                  <p>
                    {loading ? "Checking payment availability…" : "Payment is currently unavailable."}
                  </p>
                )}
              </section>
              {error && active && (
                <p role="alert" className="checkout-error">
                  {error}
                </p>
              )}
              {review && active && (
                <label className="review-quote">
                  <input
                    type="checkbox"
                    checked={review === "accepted"}
                    onChange={(event) => {
                      setReview(event.target.checked ? "accepted" : "required");
                      setError("");
                    }}
                  />
                  I’ve reviewed the updated total of {rupees(active.total)}.
                </label>
              )}
              <button
                className="shop-action place-order"
                type="submit"
                disabled={!active || placing || loading || review === "required"}
              >
                {placing
                  ? "Placing your order…"
                  : active && !loading
                    ? "Place Order — " + rupees(active.total)
                    : "Place Order"}
              </button>
              <span role="status" className="sr-only">
                {placing ? "Placing your order…" : active ? "Order total " + rupees(active.total) : ""}
              </span>
              {!active && !loading && (
                <a className="text-action" href="#order-review">
                  Review order summary
                </a>
              )}
            </fieldset>
          </form>
        </>
      )}
    </main>
  );
}

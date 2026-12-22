import { isValidCategorySlug } from "@/data/categories";
import { siteUrl } from "./seo";
import { clearAnalyticsStorage, grantedSince } from "./analyticsConsent";
import type { Breakdown, Receipt } from "./orders";
import type { CartDetailItem, Product } from "@/types";

const measurementId = process.env.NEXT_PUBLIC_GA_ID?.trim();
type EventName = "page_view" | "view_item_list" | "select_item" | "view_item" |
  "add_to_cart" | "remove_from_cart" | "view_cart" | "begin_checkout" | "purchase" | "whatsapp_click";
type Command = [string, ...unknown[]];
type TagWindow = Window & { dataLayer: IArguments[]; gtag: (...args: Command) => void };

let frame: HTMLIFrameElement | undefined;
let tag: TagWindow | undefined;
let blocked = false;
let finishPurchase: (() => void) | undefined;
const pending: Command[] = [];
let current = "";
let referrer = "";
const seen = new Map<string, string>();

function enabled() {
  return !blocked && process.env.NODE_ENV === "production" && !!measurementId && /^G-[A-Z0-9]+$/.test(measurementId)
    && location.origin === siteUrl && grantedSince() !== undefined;
}

export function stopAnalytics() {
  finishPurchase?.();
  if (tag) Reflect.set(tag, "ga-disable-" + measurementId, true);
  tag = undefined;
  pending.length = 0;
  current = referrer = "";
  seen.clear();
  frame?.remove();
  frame = undefined;
}

// Enhanced Measurement observes the document where gtag runs. Give it a
// fixed, empty document with no forms, outbound links or SPA history changes.
function start() {
  const element = document.createElement("iframe");
  element.hidden = true;
  element.title = "Analytics";
  element.referrerPolicy = "no-referrer";
  element.src = "/analytics/frame.html";
  element.onload = () => {
    try {
      if (element !== frame || !enabled()) return;
      const target = element.contentWindow as TagWindow;
      if (target.location.href !== siteUrl + "/analytics/frame.html") return;
      target.dataLayer = [];
      target.gtag = function () {
        // Google's direct tag expects the arguments object for each command.
        // eslint-disable-next-line prefer-rest-params
        target.dataLayer.push(arguments);
      };
      target.gtag("consent", "default", {
        analytics_storage: "granted",
        ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
      });
      target.gtag("js", new Date());
      target.gtag("config", measurementId, {
        send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        page_referrer: "", page_location: siteUrl + current, page_title: "The Origin",
      });
      const script = target.document.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
      script.onerror = () => {
        if (frame === element) {
          blocked = true;
          stopAnalytics();
        }
      };
      target.document.head.append(script);
      tag = target;
      for (const command of pending.splice(0)) target.gtag(...command);
    } catch {
      stopAnalytics();
    }
  };
  frame = element;
  document.body.append(element);
}

function send(name: EventName, values: Record<string, unknown> = {}) {
  const command: Command = ["event", name, {
    ...values, send_to: measurementId, page_location: siteUrl + current,
    page_referrer: referrer, page_title: "The Origin | " + (current === "/" ? "Home" : current.slice(1)),
  }];
  if (tag) tag.gtag(...command);
  else if (pending.length < 100) pending.push(command);
}

// Never use document.title, document.referrer, query strings or fragments.
// A product path must first match a product returned by the public API.
function visit(action?: () => void, productSlug?: string) {
  try {
    if (!enabled()) return stopAnalytics();
    const path = location.pathname;
    if (path !== current) {
      if (path.startsWith("/products/")) {
        if (!productSlug || path !== "/products/" + productSlug) return;
      } else if (!["/", "/products", "/cart", "/checkout"].includes(path)
        && !isValidCategorySlug(path.slice(1)) && !/^\/policies\/(privacy|terms|shipping|returns)$/.test(path)) {
        return stopAnalytics();
      }
      referrer = current ? siteUrl + current : "";
      current = path;
      seen.clear();
      if (!frame) start();
      send("page_view");
    }
    action?.();
  } catch {
    // Analytics and storage failures must never propagate to the storefront.
  }
}

export function syncAnalytics() {
  if (grantedSince() === undefined) {
    stopAnalytics();
    clearAnalyticsStorage();
    return;
  }
  // On acceptance use the current rendered product, never a cached event.
  const gallery = Array.from(document.querySelectorAll<HTMLElement>(".product-gallery[data-product-slug]"))
    .find((element) => location.pathname === "/products/" + element.dataset.productSlug);
  visit(undefined, gallery?.dataset.productSlug);
}

function first(key: string, version = "1") {
  if (seen.get(key) === version) return false;
  seen.set(key, version);
  return true;
}

function item(product: Product, quantity = 1) {
  return {
    item_id: product.id, item_name: product.name, item_category: product.category,
    quantity, price: product.unitPrice,
    discount: discount(product.originalPrice ?? product.unitPrice, product.unitPrice),
  };
}

function discount(list: number, selling: number) {
  return Math.max(0, Math.round(list * 100) - Math.round(selling * 100)) / 100;
}

function merchandise(items: ReturnType<typeof item>[]) {
  const value = items.reduce((sum, line) => sum + Math.round(line.price * 100) * line.quantity, 0) / 100;
  return { currency: "PKR", value, items };
}

export function viewProduct(product: Product) {
  visit(() => {
    if (current === "/products/" + product.slug && first("view_item")) {
      send("view_item", merchandise([item(product)]));
    }
  }, product.slug);
}

export type ListId = "featured" | "catalogue" | "related" | "ritual";

export function productList(list: ListId, products: Product[], selected?: number) {
  visit(() => {
    const item_list_id = list === "catalogue" && current !== "/products" ? current.slice(1) : list;
    const items = products.map((p, index) => ({ ...item(p), index, item_list_id }));
    if (selected !== undefined) {
      if (items[selected]) send("select_item", { item_list_id, items: [items[selected]] });
    } else if (items.length && first(list, JSON.stringify(items))) {
      send("view_item_list", { item_list_id, items });
    }
  });
}

export function cartChange(product: Product, delta: number) {
  visit(() => {
    if (delta) send(delta > 0 ? "add_to_cart" : "remove_from_cart", merchandise([item(product, Math.abs(delta))]));
  });
}

export function cartEvent(name: "view_cart" | "remove_from_cart", lines: CartDetailItem[]) {
  visit(() => {
    if (name === "view_cart" && !first(name)) return;
    send(name, merchandise(lines.map(({ product, quantity }) => item(product, quantity))));
  });
}

// A successful order may have exhausted stock and already been removed
// from the bag by reconciliation. Prices always come from the order itself.
function orderItems(order: Breakdown, products: Product[]) {
  return order.items.map((line) => {
    const product = products.find((p) => p.slug === line.slug);
    return {
      item_id: product?.id ?? line.slug, item_name: line.name, item_category: product?.category,
      quantity: line.quantity, price: Number(line.unitPrice),
      discount: discount(Number(line.listPrice), Number(line.unitPrice)),
    };
  });
}

export function beginCheckout(quote: Breakdown, products: Product[]) {
  visit(() => {
    if (current === "/checkout" && first("begin_checkout")) {
      send("begin_checkout", { currency: "PKR", value: Number(quote.subtotal), items: orderItems(quote, products) });
    }
  });
}

export function purchase(receipt: Receipt, products: Product[], recovered = false) {
  let dispatched: Promise<void> | undefined;
  visit(() => {
    const reference = receipt.reference;
    if (recovered && !(Date.parse(receipt.createdAt) >= (grantedSince() ?? Infinity))) return;
    if (current !== "/checkout" || !/^OR-[A-F0-9]{12}$/.test(reference) || !first("purchase:" + reference)) return;
    const items = orderItems(receipt, products);
    try {
      const key = "origin.ga.orders";
      const recent = (localStorage.getItem(key) ?? "").split(",").filter(Boolean);
      if (recent.includes(reference)) return;
      localStorage.setItem(key, [...recent.slice(-49), reference].join(","));
    } catch {
      // The public transaction ID also deduplicates purchases in GA4.
    }
    // A cold checkout recovery can finish before the tag loads. The order
    // already exists. Bound the handoff before the full /track navigation.
    dispatched = new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        finishPurchase = undefined;
        resolve();
      };
      const timer = setTimeout(done, 400);
      finishPurchase = done;
      try {
        send("purchase", {
          transaction_id: reference, currency: "PKR", value: Number(receipt.subtotal),
          shipping: Number(receipt.delivery), payment_type: "COD", items,
          event_callback: done, event_timeout: 350,
        });
      } catch {
        done();
      }
    });
  });
  return dispatched;
}

export function whatsappClick(placement: "footer" | "floating") {
  visit(() => send("whatsapp_click", { placement }));
}

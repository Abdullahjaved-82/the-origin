export const statuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;
export type Status = (typeof statuses)[number];

export interface Breakdown {
  items: {
    name: string;
    slug: string;
    quantity: number;
    listPrice: string;
    unitPrice: string;
    lineTotal: string;
  }[];
  subtotal: string;
  discount: string;
  delivery: string;
  total: string;
}

export interface Receipt extends Breakdown {
  reference: string;
  status: Status;
  paymentStatus: "unpaid" | "collected" | "refunded";
  createdAt: string;
  history: { event: string; at: string; status: string; paymentStatus: string }[];
}

export interface AdminOrder extends Receipt {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  province_or_territory: string;
  postal_code: string | null;
  notes: string | null;
}

export interface DeliverySettings {
  standard: string;
  minimum: string | null;
  freeShipping: boolean;
  cod: boolean;
}

export function pkr(amount: string) {
  const [whole, fraction] = amount.split(".");
  return "PKR " + BigInt(whole).toLocaleString("en-PK") + (Number(fraction) ? "." + fraction : "");
}

export function orderDate(value: string) {
  return new Date(value).toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export const fieldClass =
  "mt-2 w-full min-w-0 border border-border bg-surface px-3 py-3 text-base text-brand-primary outline-offset-2 focus:outline-2 focus:outline-brand-accent aria-invalid:border-red-700";
export const buttonClass =
  "inline-flex min-h-12 cursor-pointer items-center justify-center bg-brand-primary px-6 py-3 text-sm font-medium tracking-wide text-canvas transition hover:bg-brand-primary-hover disabled:cursor-wait disabled:opacity-55";
export const eyebrow = "text-[11px] font-medium uppercase tracking-[0.2em] text-brand-accent";

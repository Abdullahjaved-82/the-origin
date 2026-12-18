"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { mutate, type AdminProduct } from "../api";

/**
 * Server Actions for admin product and inventory edits.
 *
 * Two rules hold throughout:
 *  1. The browser submits fields; it never submits an actor id, a stock level,
 *     or a bearer token. The API derives the actor from the verified session.
 *  2. Every action revalidates the admin pages after a successful mutation, so
 *     the lists reflect the change without a manual refresh. The public product
 *     cache is invalidated by the API itself at the same moment.
 */

export interface ActionState {
  message: string;
  fields?: Record<string, string>;
}

/** Empty form values become null rather than the string "null". */
function text(form: FormData, key: string): string | null {
  const value = form.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function money(form: FormData, key: string): number | null {
  const value = text(form, key);
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function checkbox(form: FormData, key: string): boolean {
  return form.get(key) === "on" || form.get(key) === "true";
}

/** One benefit per line, de-duplicated and trimmed. */
function lines(form: FormData, key: string): string[] {
  const value = form.get(key);
  if (typeof value !== "string") return [];
  return Array.from(
    new Set(
      value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
    )
  );
}

function fieldsFrom(error: { fields?: Record<string, string> }): ActionState {
  return {
    message: "",
    fields: error.fields,
  };
}

function payload(form: FormData) {
  const discount = money(form, "discountPrice");
  const gallery = text(form, "gallery");
  let images: unknown;
  if (gallery) {
    try { images = JSON.parse(gallery); }
    catch { return null; }
  }
  return {
    name: text(form, "name") ?? "",
    slug: text(form, "slug") ?? "",
    description: text(form, "description"),
    price: money(form, "price"),
    category: text(form, "category") ?? "",
    ...(gallery ? { gallery: images } : {}),
    isAvailable: checkbox(form, "isAvailable"),
    sku: text(form, "sku"),
    discountPrice: discount,
    benefits: lines(form, "benefits"),
    ingredients: text(form, "ingredients"),
    usageInstructions: text(form, "usageInstructions"),
  };
}

function refreshCatalogue() {
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/[category]", "page");
  revalidatePath("/cart");
}

/**
 * New drafts need publication and availability for display, plus stock for sale.
 */
export async function createProduct(
  _previous: ActionState | null,
  form: FormData
): Promise<ActionState> {
  if (!(form instanceof FormData)) return { message: "The form could not be read." };

  const body = payload(form);
  if (!body) return { message: "Invalid gallery. Reload and try again." };
  if (body.price === null) return { message: "", fields: { price: "A price is required" } };

  const result = await mutate<{ data: AdminProduct }>("/api/admin/products", "POST", body);
  if (!result.ok) {
    if (result.status === 401 || result.status === 403) redirect("/admin/login");
    return { ...fieldsFrom(result), message: result.message };
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  refreshCatalogue();
  redirect(`/admin/products/${result.data.data.id}`, RedirectType.push);
}

/** Edit every catalogue field, including publication, in one save. */
export async function editProduct(
  _previous: ActionState | null,
  form: FormData
): Promise<ActionState> {
  if (!(form instanceof FormData)) return { message: "The form could not be read." };
  const id = text(form, "id");
  if (!id) return { message: "Missing product id." };

  const fields = payload(form);
  if (!fields) return { message: "Invalid gallery. Reload and try again." };
  const body = { ...fields, publicationStatus: text(form, "publicationStatus") ?? "draft" };
  if (body.price === null) return { message: "", fields: { price: "A price is required" } };

  const result = await mutate<{ data: AdminProduct }>(
    `/api/admin/products/${id}`,
    "PATCH",
    body
  );
  if (!result.ok) {
    if (result.status === 401 || result.status === 403) redirect("/admin/login");
    return { ...fieldsFrom(result), message: result.message };
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}`);
  revalidatePath("/admin/inventory");
  refreshCatalogue();
  return { message: "Saved." };
}

/**
 * Publish, unpublish or archive from the list. Status only: this action cannot
 * change any other field.
 */
export async function setPublication(
  id: string,
  publicationStatus: "draft" | "published" | "archived"
): Promise<ActionState> {
  const result = await mutate<{ data: AdminProduct }>(
    `/api/admin/products/${id}/publication`,
    "PATCH",
    { publicationStatus }
  );
  if (!result.ok) {
    if (result.status === 401 || result.status === 403) redirect("/admin/login");
    return { message: result.message };
  }
  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}`);
  revalidatePath("/admin/inventory");
  refreshCatalogue();
  return { message: "" };
}

/**
 * Record an opening count or an adjustment.
 *
 * The quantity is whatever the administrator physically counted. Nothing here
 * assumes a starting value, and the database rejects a second opening entry.
 */
export async function adjustStock(
  _previous: ActionState | null,
  form: FormData
): Promise<ActionState> {
  if (!(form instanceof FormData)) return { message: "The form could not be read." };
  const id = text(form, "id");
  const reason = text(form, "reason");
  const opening = checkbox(form, "opening");
  const raw = text(form, "delta");

  if (!id) return { message: "Missing product id." };
  if (!reason) return { message: "", fields: { reason: "A reason is required" } };
  if (raw === null) {
    return {
      message: "",
      fields: { delta: opening ? "Enter the counted quantity" : "Enter an adjustment" },
    };
  }
  const delta = Number(raw);
  if (!Number.isInteger(delta)) {
    return { message: "", fields: { delta: "Use a whole number" } };
  }
  if (!opening && delta === 0) {
    return { message: "", fields: { delta: "An adjustment must change the level" } };
  }
  if (opening && delta < 0) {
    return { message: "", fields: { delta: "An opening count cannot be negative" } };
  }

  const result = await mutate<{ data: { stock: number } }>(
    `/api/admin/products/${id}/inventory`,
    "POST",
    { delta, reason, opening }
  );
  if (!result.ok) {
    if (result.status === 401 || result.status === 403) redirect("/admin/login");
    return { ...fieldsFrom(result), message: result.message };
  }

  revalidatePath("/admin/inventory");
  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}`);
  refreshCatalogue();
  return {
    message: opening
      ? `Opening count recorded: ${result.data.data.stock} in stock.`
      : `Stock updated: ${result.data.data.stock} in stock.`,
  };
}

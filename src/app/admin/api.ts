import "server-only";
import { cookies } from "next/headers";
import { accessCookie } from "./session";

/**
 * Server-only client for the admin API.
 *
 * These functions run inside Server Components and Server Actions, never in the
 * browser. The access token stays in an HTTP-only cookie and the bearer header
 * is only ever attached on the server, so no admin credential or database
 * detail reaches client JavaScript.
 */

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  category: string;
  imageUrl: string | null;
  gallery?: { revision: string; images: { id: string; url: string; alt: string }[] };
  isAvailable: boolean;
  createdAt: string;
  /** null means uncounted; it cannot be sold until an opening count is recorded. */
  stock: number | null;
  sku: string | null;
  discountPrice: number | null;
  benefits: string[];
  ingredients: string | null;
  usageInstructions: string | null;
  publicationStatus: "draft" | "published" | "archived";
}

export interface InventoryMovement {
  id: string;
  createdAt: string;
  kind: "opening" | "adjustment" | "sale" | "restock";
  stockBefore: number | null;
  delta: number;
  stockAfter: number;
  orderId: string | null;
  actorId: string | null;
  reason: string;
}

export interface CategoryOption {
  slug: string;
  name: string;
}

export type AdminResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string; fields?: Record<string, string> };

function apiBase(): string | null {
  const value = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  return value || null;
}

async function adminToken(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(accessCookie)?.value ?? null;
}

/** Pull a field-level message out of the API's `details` array, if present. */
function toFieldMap(details: unknown): Record<string, string> | undefined {
  if (!Array.isArray(details)) return undefined;
  const map: Record<string, string> = {};
  for (const entry of details) {
    if (
      entry &&
      typeof entry === "object" &&
      typeof (entry as { field?: unknown }).field === "string" &&
      typeof (entry as { message?: unknown }).message === "string"
    ) {
      map[(entry as { field: string }).field] = (entry as { message: string }).message;
    }
  }
  return Object.keys(map).length > 0 ? map : undefined;
}

/**
 * Perform an authenticated request against the Express backend.
 *
 * Never throws for HTTP or transport failures: every caller renders an error
 * state, and a thrown exception inside a Server Component would hide the whole
 * page. A 401/403 is reported as-is so the page can redirect to sign-in.
 */
async function request<T>(
  path: string,
  init: RequestInit = {}
): Promise<AdminResult<T>> {
  const base = apiBase();
  if (!base) {
    return { ok: false, status: 503, code: "CONFIG", message: "The API URL is not configured." };
  }
  const token = await adminToken();
  if (!token) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Please sign in again." };
  }

  try {
    const response = await fetch(`${base}${path}`, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      const error = payload?.error as
        | { code?: string; message?: string; details?: unknown }
        | undefined;
      return {
        ok: false,
        status: response.status,
        code: error?.code ?? "ERROR",
        // Only the API's own client-safe message is surfaced, never a raw body.
        message: error?.message ?? "The request could not be completed.",
        fields: toFieldMap(error?.details),
      };
    }

    return { ok: true, data: payload as T };
  } catch {
    return {
      ok: false,
      status: 503,
      code: "UNAVAILABLE",
      message: "The product service is unavailable. Please try again.",
    };
  }
}

export interface ProductListPage {
  products: AdminProduct[];
  total: number;
}

export async function fetchAdminProducts(params: {
  category?: string;
  publicationStatus?: string;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<AdminResult<ProductListPage>> {
  const search = new URLSearchParams();
  if (params.category) search.set("category", params.category);
  if (params.publicationStatus) search.set("publicationStatus", params.publicationStatus);
  if (params.search) search.set("search", params.search);
  search.set("limit", String(params.limit ?? 50));
  search.set("offset", String(params.offset ?? 0));

  const result = await request<{ data: AdminProduct[]; total: number }>(
    `/api/admin/products?${search.toString()}`
  );
  if (!result.ok) return result;
  return { ok: true, data: { products: result.data.data, total: result.data.total } };
}

export async function fetchAdminProduct(id: string): Promise<AdminResult<AdminProduct>> {
  const result = await request<{ data: AdminProduct }>(`/api/admin/products/${id}`);
  if (!result.ok) return result;
  return { ok: true, data: result.data.data };
}

export async function fetchCategories(): Promise<AdminResult<CategoryOption[]>> {
  const result = await request<{ data: CategoryOption[] }>("/api/admin/categories");
  if (!result.ok) return result;
  return { ok: true, data: result.data.data };
}

export interface InventoryOverview {
  products: AdminProduct[];
  total: number;
  uncounted: number;
}

export async function fetchInventory(): Promise<AdminResult<InventoryOverview>> {
  const result = await request<{
    data: AdminProduct[];
    total: number;
    uncounted: number;
  }>("/api/admin/inventory?limit=100");
  if (!result.ok) return result;
  return {
    ok: true,
    data: {
      products: result.data.data,
      total: result.data.total,
      uncounted: result.data.uncounted,
    },
  };
}

export async function fetchMovements(
  productId: string
): Promise<AdminResult<InventoryMovement[]>> {
  const result = await request<{ data: InventoryMovement[] }>(
    `/api/admin/products/${productId}/inventory?limit=50`
  );
  if (!result.ok) return result;
  return { ok: true, data: result.data.data };
}

/** Mutation helper used by the Server Actions. */
export async function mutate<T>(
  path: string,
  method: "POST" | "PATCH",
  body: unknown
): Promise<AdminResult<T>> {
  return request<T>(path, { method, body: JSON.stringify(body) });
}

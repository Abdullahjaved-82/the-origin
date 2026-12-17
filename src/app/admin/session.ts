import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export const accessCookie = "origin-admin-access";
export const refreshCookie = "origin-admin-refresh";
export const cookieOptions = {
  path: "/admin",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
} as const;

function serviceUrl(value: string | undefined) {
  if (!value) throw new Error("Missing auth configuration");
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new Error("Insecure auth configuration");
  }
  return url.href.replace(/\/+$/, "");
}

// Each action has its own in-memory client. Never share a signed-in client
// across requests or serialize its session into a client component.
export function createAuth() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key) throw new Error("Missing auth configuration");
  return createClient(serviceUrl(process.env.NEXT_PUBLIC_SUPABASE_URL), key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (url, init) => fetch(url, {
        ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
      }),
    },
  }).auth;
}

type AdminCheck = { status: 200; email: string | null } | { status: 401 | 403 | 503 };

export async function verifyAdmin(token: string): Promise<AdminCheck> {
  try {
    const api = serviceUrl(process.env.NEXT_PUBLIC_API_URL);
    const response = await fetch(`${api}/api/admin/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 401 || response.status === 403) return { status: response.status };
    if (response.status !== 200) return { status: 503 };
    const { data } = await response.json();
    if (data?.email === null || typeof data?.email === "string") {
      return { status: 200, email: data.email };
    }
  } catch {
    // Do not pass transport errors, headers or upstream messages to the browser.
  }
  return { status: 503 };
}

export async function readAdmin(): Promise<AdminCheck | { status: "refresh" }> {
  const jar = await cookies();
  const token = jar.get(accessCookie)?.value;
  const result: AdminCheck = token ? await verifyAdmin(token) : { status: 401 };
  if (result.status === 401 && jar.get(refreshCookie)?.value) return { status: "refresh" };
  return result;
}

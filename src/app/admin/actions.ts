"use server";

import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { accessCookie, cookieOptions, createAuth, refreshCookie, verifyAdmin } from "./session";

const invalid = "Check your email and password and try again.";
const denied = "This account does not have administrator access.";
const unavailable = "We couldn't verify access. Please try again shortly.";

async function establishSession(credentials: { email: string; password: string } | { refresh_token: string }) {
  const jar = await cookies();
  try {
    const auth = createAuth();
    const { data, error } = "email" in credentials
      ? await auth.signInWithPassword(credentials)
      : await auth.refreshSession(credentials);
    if (error || !data.session) {
      return error?.status && [400, 401, 403].includes(error.status) ? invalid : unavailable;
    }

    const { access_token, refresh_token, expires_in } = data.session;
    const result = await verifyAdmin(access_token);
    if (result.status !== 200) {
      await auth.signOut({ scope: "local" });
      return result.status === 403 ? denied : unavailable;
    }

    jar.set(accessCookie, access_token, { ...cookieOptions, maxAge: expires_in });
    jar.set(refreshCookie, refresh_token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 });
    return null;
  } catch {
    return unavailable;
  }
}

export async function login(_previous: string | null, form: FormData) {
  if (!(form instanceof FormData)) return invalid;
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || !email.trim() || email.length > 254 ||
      typeof password !== "string" || !password || password.length > 1024) {
    return invalid;
  }
  const error = await establishSession({ email: email.trim(), password });
  if (error) return error;
  redirect("/admin", RedirectType.replace);
}

async function clearSession() {
  const jar = await cookies();
  jar.set(accessCookie, "", { ...cookieOptions, maxAge: 0 });
  jar.set(refreshCookie, "", { ...cookieOptions, maxAge: 0 });
}

export async function renewSession() {
  const token = (await cookies()).get(refreshCookie)?.value;
  if (!token || await establishSession({ refresh_token: token })) {
    await clearSession();
    redirect("/admin/login", RedirectType.replace);
  }
  redirect("/admin", RedirectType.replace);
}

export async function logout() {
  const jar = await cookies();
  const access = jar.get(accessCookie)?.value;
  const refresh = jar.get(refreshCookie)?.value;
  await clearSession();
  try {
    if (refresh) {
      const auth = createAuth();
      if (access) await auth.setSession({ access_token: access, refresh_token: refresh });
      else await auth.refreshSession({ refresh_token: refresh });
      await auth.signOut({ scope: "local" });
    }
  } catch {
    // Local logout must still succeed during an Auth outage.
  }
  redirect("/admin/login", RedirectType.replace);
}

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { z } from "zod";
import type { Env } from "../config/env.js";

type Settings = Pick<Env, "RESEND_API_KEY" | "EMAIL_FROM" | "EMAIL_REPLY_TO" | "ADMIN_NOTIFICATION_EMAIL">;
export type MailConfig = { key: string; from: string; reply: string; admin?: string };
const usableKey = /^[\x21-\x7e]{16,256}$/;

export function email(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 254 || /[\r\n]/.test(value)) return;
  return z.email().safeParse(value).success ? value : undefined;
}

export function configuration(settings: Settings): MailConfig | undefined {
  const { RESEND_API_KEY: key, EMAIL_FROM: from } = settings;
  const reply = email(settings.EMAIL_REPLY_TO);
  if (!key || !usableKey.test(key) || !reply || !from || /[\r\n]/.test(from)) return;
  const sender = email(/^[^<>,;\r\n]{1,100}<([^<>]+)>$/.exec(from)?.[1] ?? from);
  if (!sender?.toLowerCase().endsWith("@updates.theorigincare.com")) return;
  return { key, from: "The Origin <" + sender + ">", reply, admin: email(settings.ADMIN_NOTIFICATION_EMAIL) };
}

// Only ciphertext crosses the database boundary. HKDF separates the queue
// key from the provider credential. Drain pending messages before rotation.
function queueKey(secret: string) {
  return Buffer.from(hkdfSync("sha256", secret, "", "the-origin/email-outbox/v1", 32));
}

export function seal(secret: string, context: string, value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", queueKey(secret), iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

export function unseal(secret: string, context: string, value: string) {
  const data = Buffer.from(value, "base64url");
  const cipher = createDecipheriv("aes-256-gcm", queueKey(secret), data.subarray(0, 12));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString("utf8");
}

export function receiptEnvelope(key: string | undefined, recipient: string | null | undefined, token: string) {
  if (!key || !usableKey.test(key) || !email(recipient)) return "";
  try {
    return seal(key, "receipt/" + recipient, token);
  } catch {
    console.warn("[mail] Receipt link unavailable.");
    return "";
  }
}

export type Outcome = {
  result: "sent" | "invalid" | "retry" | "quota" | "configuration" | "skipped" | "failed";
  delay?: number;
};

export async function sendEmail(key: string, id: string, body: string, request = fetch): Promise<Outcome> {
  try {
    const response = await request("https://api.resend.com/emails", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + key, "Content-Type": "application/json",
        "Idempotency-Key": "the-origin/order/" + id,
      },
      body,
    });
    const data = await response.json().catch(() => null) as { id?: string; name?: string } | null;
    if (response.ok) return { result: data?.id ? "sent" : "retry" };
    const { status } = response;
    if (data?.name === "daily_quota_exceeded" || data?.name === "monthly_quota_exceeded") {
      const day = 86400;
      return { result: "quota", delay: data.name === "daily_quota_exceeded"
        ? day - Math.floor(Date.now() / 1000) % day + 5 : day };
    }
    if (status === 401 || status === 403) return { result: "configuration" };
    if (status === 429 || status === 408 || status >= 500 ||
        (status === 409 && data?.name === "concurrent_idempotent_requests")) {
      const retry = Number(response.headers.get("retry-after"));
      return { result: "retry", delay: Number.isFinite(retry) ? Math.min(86400, Math.ceil(retry)) : 0 };
    }
    return { result: "invalid" };
  } catch {
    // Includes timeout and connection loss after a possible provider acceptance.
    return { result: "retry" };
  }
}

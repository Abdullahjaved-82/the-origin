export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function checkoutRequest<T>(
  path: "" | "/quote" | "/track",
  body: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  const timeout = AbortSignal.timeout(25000);
  const response = await fetch(`${base}/api/checkout${path}`, {
    method: "POST",
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
  });
  const payload = await response.json();
  if (!response.ok) {
    const fields: Record<string, string> = {};
    for (const issue of payload.error?.details ?? [])
      fields[issue.field.replace(/^customer\./, "")] = issue.message;
    throw new CheckoutError(payload.error?.message ?? "Please try again.", payload.error?.code, fields);
  }
  if (!payload.data) throw new Error("Missing order data");
  return payload.data;
}

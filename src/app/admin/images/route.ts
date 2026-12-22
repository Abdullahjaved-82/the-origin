import { cookies } from "next/headers";
import { accessCookie } from "../session";

// The admin cookie is scoped to /admin. Only relay same-origin browser uploads
// to the fixed Express endpoint, never exposing a bearer token to JavaScript.
export async function POST(request: Request) {
  const fail = (status: number, message: string) => Response.json({ error: { message } }, { status });
  const origin = request.headers.get("origin");
  // Next can normalize loopback hosts in request.url. Match the browser's Host
  // and the original scheme, and require our non-simple request header.
  const protocol = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.slice(0, -1);
  if (origin !== `${protocol}://${request.headers.get("host")}` || request.headers.get("x-origin-upload") !== "1") {
    return fail(403, "Upload request denied.");
  }
  const token = (await cookies()).get(accessCookie)?.value;
  if (!token) return fail(401, "Please sign in again.");
  const size = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size < 1 || size > 4 * 1024 * 1024) {
    return fail(413, "Choose a file up to 4 MiB.");
  }
  const type = request.headers.get("content-type") ?? "";
  if (!["image/jpeg", "image/png", "image/webp"].includes(type)) return fail(415, "Choose JPEG, PNG or WebP.");
  try {
    const website = new URL(request.url).searchParams.get("purpose") === "website";
    const api = new URL(website ? "/api/admin/website/images" : "/api/admin/images", process.env.NEXT_PUBLIC_API_URL);
    if (api.protocol !== "https:" && !["127.0.0.1", "localhost"].includes(api.hostname)) throw new Error();
    const response = await fetch(api, {
      method: "POST", body: await request.arrayBuffer(), redirect: "error", cache: "no-store",
      signal: AbortSignal.timeout(40000),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": type },
    });
    if (response.status === 401 || response.status === 403) return fail(response.status, "Please sign in again.");
    if (response.status >= 500) return fail(503, "Upload unavailable. Please retry.");
    const result = await response.json();
    if (!response.ok) return fail(response.status, result.error?.message ?? "Invalid image.");
    const { id, url } = result.data;
    return Response.json({ id, url }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return fail(503, "Upload failed. Please retry.");
  }
}

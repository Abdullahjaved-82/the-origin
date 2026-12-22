import { NextResponse, type NextRequest } from "next/server";
import { isValidCategorySlug } from "@/data/categories";
import { policyTitles } from "@/lib/website";

const rootRoutes = new Set([
  "admin", "cart", "checkout", "products", "track", "robots.txt", "sitemap.xml",
  "favicon.ico", "apple-icon.png", "icon.svg", "file.svg", "globe.svg", "next.svg", "vercel.svg", "window.svg",
]);

// Cache Components sends the shell before a page can call notFound(). Check
// document requests before streaming, leaving RSC navigation to the page.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const [, section, slug] = pathname.split("/");
  const missing = () => NextResponse.rewrite(new URL("/404/missing", request.url));
  if (!slug) {
    return rootRoutes.has(section) || isValidCategorySlug(section) ? NextResponse.next() : missing();
  }
  const product = section === "products";
  if (product ? !/^[a-z0-9-]{1,200}$/.test(slug) : !Object.hasOwn(policyTitles, slug)) {
    return missing();
  }
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!base) return NextResponse.next();
  const path = product ? "/api/products/" : "/api/website/policies/";
  try {
    const response = await fetch(base + path + slug, {
      method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(product ? 12000 : 3000),
    });
    if (response.status === 404) return missing();
    if (response.ok || response.status === 405) return NextResponse.next();
  } catch {
    // Never turn a temporary outage into a permanent removal from search.
  }
  return new NextResponse("Temporarily unavailable", {
    status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" },
  });
}

export const config = {
  matcher: [
    "/:segment",
    { source: "/products/:slug", missing: [{ type: "header", key: "rsc" }] },
    { source: "/policies/:slug", missing: [{ type: "header", key: "rsc" }] },
  ],
};

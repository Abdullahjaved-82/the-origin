// Test double for PostgREST and Auth, with the real Express app and a disposable TLS database.
// Start after building backend and applying database/tests/backend_access.sql followed by 006.
import assert from "node:assert/strict";
import { createServer } from "node:http";

const url = new URL(process.env.TEST_DATABASE_URL);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.username, "origin_api");
assert.equal(url.pathname, "/origin_foundation_test");
assert.ok(!url.search || url.search === "?sslmode=verify-full");
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: url.href,
  SUPABASE_URL: "http://127.0.0.1:3302",
  FRONTEND_URL: "http://127.0.0.1:3300",
  SUPABASE_PUBLISHABLE_KEY: "local-test",
  ADMIN_USER_ID: "11111111-1111-4111-8111-111111111111",
});
const { createApp } = await import("../dist/app.js");
const { query } = await import("../dist/lib/db.js");
const slugs = ["daily-hydration-moisturizer", "natural-glow-bb-cream"];
for (const [i, slug] of slugs.entries()) {
  await query("update public.products set name=$1,price=$2,description=$3 where slug=$4", [
    i ? "Natural Glow BB Cream" : "Daily Hydration Moisturizer",
    i ? 1450 : 1250,
    "For soft, hydrated skin.",
    slug,
  ]);
}
createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  res.setHeader("content-type", "application/json");
  if (url.pathname === "/auth/v1/user" && req.headers.authorization === "Bearer fixture-admin") {
    return res.end(JSON.stringify({ id: process.env.ADMIN_USER_ID, email: "fixture@example.test" }));
  }
  if (url.pathname !== "/rest/v1/products") {
    res.statusCode = 400;
    return res.end(JSON.stringify({ message: "Invalid credentials" }));
  }
  const rows = await query(
    `select id,slug,name,description,price::float8,storefront_price::float8,category,
    image_url,is_available,can_purchase,created_at from public.products
    where slug=any($1) and publication_status='published' and is_available order by slug`,
    [slugs],
  );
  const slug = url.searchParams.get("slug")?.slice(3);
  const ids = url.searchParams.get("id");
  res.end(
    JSON.stringify(rows.filter((row) => (!slug || row.slug === slug) && (!ids || ids.includes(row.id)))),
  );
}).listen(3302, "127.0.0.1");
createApp().listen(3301, "127.0.0.1", () => console.log("Local checkout fixture ready"));

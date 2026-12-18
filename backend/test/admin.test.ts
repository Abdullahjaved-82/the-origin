import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { test } from "node:test";

const admin = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";

async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return `http://127.0.0.1:${address.port}`;
}

test("admin API", async (t) => {
  // Use the real Supabase and Redis clients against loopback services only.
  const authRequests: string[] = [];
  let cacheReads = 0;
  const upstream = createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.headers.authorization === "Bearer test-cache") {
      cacheReads++;
      const cached = { result: "[]" };
      return res.end(JSON.stringify(req.url === "/pipeline" ? [cached] : cached));
    }
    if (req.url?.startsWith("/rest/v1/products?")) {
      assert.equal(req.headers.authorization, "Bearer test-key");
      return res.end("[]");
    }
    assert.equal(req.url, "/auth/v1/user");
    const bearer = req.headers.authorization ?? "";
    authRequests.push(bearer);
    if (bearer === "Bearer invalid" || bearer === "Bearer offline") {
      res.statusCode = bearer.endsWith("invalid") ? 401 : 500;
      return res.end(JSON.stringify({ message: "private upstream error" }));
    }
    res.end(JSON.stringify({
      id: bearer === "Bearer verified" ? admin : other,
      email: "owner@example.test",
      user_metadata: { role: "admin", id: admin },
    }));
  });
  t.after(() => upstream.close());
  const url = await listen(upstream);
  Object.assign(process.env, {
    NODE_ENV: "test",
    CORS_ORIGINS: "https://shop.example.test",
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: "test-key",
    UPSTASH_REDIS_REST_URL: url,
    UPSTASH_REDIS_REST_TOKEN: "test-cache",
    ADMIN_USER_ID: "invalid-configuration",
  });
  const { createApp } = await import("../src/app.js");
  const { env } = await import("../src/config/env.js");
  const { initCache, closeCache } = await import("../src/lib/cache.js");
  const server = createServer(createApp());
  t.after(() => server.close());
  const api = await listen(server);
  const me = (authorization?: string) => fetch(`${api}/api/admin/me`, {
    headers: authorization ? { authorization } : {},
  });

  await t.test("CORS rejects unknown origins without reflecting them", async () => {
    for (const method of ["GET", "OPTIONS"]) {
      const request = (origin: string) => fetch(api + "/api/health", { method, headers: { origin } });
      const denied = await request("https://untrusted.example.test");
      assert.equal(denied.status, 403);
      assert.equal(denied.headers.get("access-control-allow-origin"), null);
      assert.doesNotMatch(await denied.text(), /untrusted|stack/i);
      const allowed = await request("https://shop.example.test");
      assert.equal(allowed.status, method === "GET" ? 200 : 204);
      assert.equal(allowed.headers.get("access-control-allow-origin"), "https://shop.example.test");
    }
  });

  await t.test("invalid configuration disables only admin access", async () => {
    assert.equal(env.ADMIN_USER_ID, undefined);
    assert.equal((await me("Bearer verified")).status, 503);
    assert.equal((await fetch(`${api}/api/health`)).status, 200);
    const response = await fetch(`${api}/api/products`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-cache"), "MISS");
    assert.deepEqual(await response.json(), { data: [], count: 0 });
  });

  await t.test("public products still use Redis with admin disabled", async () => {
    initCache();
    t.after(closeCache);
    const response = await fetch(`${api}/api/products`);
    assert.equal(response.headers.get("x-cache"), "HIT");
    assert.equal(cacheReads, 1);
  });

  env.ADMIN_USER_ID = admin;
  await t.test("rejects missing and malformed credentials before verification", async () => {
    for (const header of [undefined, "Basic abc", "Bearer", "Bearer one two", "Bearer one,two"]) {
      const response = await me(header);
      assert.equal(response.status, 401);
      assert.equal(response.headers.get("www-authenticate"), "Bearer");
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
    }
    assert.deepEqual(authRequests, []);
  });

  await t.test("invalid tokens and verification outages fail closed", async () => {
    for (const [token, status] of [["invalid", 401], ["offline", 503]] as const) {
      const response = await me(`Bearer ${token}`);
      assert.equal(response.status, status);
      assert.doesNotMatch(await response.text(), /private upstream error/);
    }
  });

  await t.test("matching email and claimed admin metadata cannot grant access", async () => {
    const response = await me("Bearer other");
    assert.equal(response.status, 403);
    assert.ok(!(await response.text()).includes(admin));
  });

  await t.test("verifies each request and exposes only the admin email", async () => {
    for (let i = 0; i < 2; i++) {
      const response = await me("bearer verified");
      assert.equal(response.status, 200);
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
      assert.deepEqual(await response.json(), { data: { email: "owner@example.test" } });
    }
    assert.deepEqual(authRequests.slice(-2), ["Bearer verified", "Bearer verified"]);
    assert.equal(cacheReads, 1);
    await closeCache();
    assert.equal((await fetch(`${api}/api/products`)).status, 200);
  });
});

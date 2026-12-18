import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { test } from "node:test";

const admin = "11111111-1111-4111-8111-111111111111";
async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return "http://127.0.0.1:" + address.port;
}

test("guest and admin orders", async (t) => {
  let visible = true;
  const id = randomUUID();
  let visibleId = id;
  const counters = new Map<string, number>();
  let invalidations = 0;
  let failLimiter = false;
  const upstream = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.headers.authorization === "Bearer fixture-redis") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const command = (args: string[]) => {
        const op = args[0].toLowerCase();
        if (op === "eval") {
          const key = args[3];
          assert.match(key, /^the-origin:checkout:(quote|track|place|phone):[a-f0-9]{64}$/);
          assert.match(args[1], /EXPIRE/);
          if (failLimiter) return { error: "limiter offline" };
          counters.set(key, (counters.get(key) ?? 0) + 1);
          return { result: counters.get(key) };
        }
        if (op === "scan") return { result: ["0", ["the-origin:products:v3:list"]] };
        assert.equal(op, "del");
        assert.equal(args[1], "the-origin:products:v3:list");
        invalidations++;
        return { result: 1 };
      };
      const input = JSON.parse(raw);
      return res.end(JSON.stringify(req.url === "/pipeline" ? input.map(command) : command(input)));
    }
    if (req.url?.startsWith("/rest/v1/products")) {
      return res.end(
        JSON.stringify(
          visible
            ? [{ id: visibleId, slug: "test", price: 30, is_available: true, can_purchase: true }]
            : [],
        ),
      );
    }
    res.end(JSON.stringify({ id: req.headers.authorization === "Bearer owner" ? admin : randomUUID() }));
  });
  t.after(() => upstream.close());
  const connection = process.env.TEST_DATABASE_URL;
  if (connection) {
    const url = new URL(connection);
    assert.equal(url.hostname, "127.0.0.1");
    assert.equal(url.pathname, "/origin_foundation_test");
    assert.equal(url.username, "origin_api");
    assert.ok(!url.search || url.search === "?sslmode=verify-full");
  }
  Object.assign(process.env, {
    NODE_ENV: "test",
    SUPABASE_URL: await listen(upstream),
    SUPABASE_PUBLISHABLE_KEY: "fixture",
    ADMIN_USER_ID: admin,
    DATABASE_URL: connection ?? "postgresql://origin_api@127.0.0.1:1/none",
  });
  process.env.UPSTASH_REDIS_REST_URL = process.env.SUPABASE_URL;
  process.env.UPSTASH_REDIS_REST_TOKEN = "fixture-redis";
  const { createApp } = await import("../src/app.js");
  const { initCache, closeCache } = await import("../src/lib/cache.js");
  initCache();
  t.after(closeCache);
  const server = createServer(createApp());
  t.after(() => server.close());
  const api = await listen(server);
  async function call(path: string, body?: unknown, auth = "owner") {
    const response = await fetch(api + "/api/" + path, {
      method: body === undefined ? "GET" : path.startsWith("admin/") ? "PATCH" : "POST",
      headers: {
        "content-type": "application/json",
        ...(auth ? { authorization: "Bearer " + auth } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: response.status, ...(await response.json()) };
  }
  const customer = {
    name: "Test Guest",
    phone: "0300-1234567",
    city: "Lahore",
    province_or_territory: "Punjab",
    address_line1: "Test address",
    notes: "private notes",
  };
  const items = [{ productId: id, quantity: 1 }];
  const token = () => randomBytes(32).toString("hex");
  const attempt = (revision: string) => ({
    key: randomUUID(),
    token: token(),
    customer,
    items,
    revision,
  });
  const delivery = "admin/settings/delivery";
  await t.test("admin access, invalid phone, forged totals and merged quantities", async () => {
    for (const path of [delivery, "admin/orders", "admin/orders/" + id]) {
      for (const body of [undefined, {}]) {
        assert.equal((await call(path, body, "")).status, 401);
        assert.equal((await call(path, body, "other")).status, 403);
      }
    }
    const valid = attempt(token());
    assert.equal(
      (await call("checkout", { ...valid, customer: { ...customer, phone: "12345" } })).status,
      400,
    );
    assert.equal((await call("checkout", { ...valid, total: 1 })).status, 400);
    assert.equal(
      (await call("checkout/quote", { items: [...items, { productId: id, quantity: 10 }] })).status,
      400,
    );
    assert.equal((await call("checkout/track", { reference: "OR-123" })).status, 400);
    assert.equal(
      (await call(delivery, { standard: "-1", minimum: null, cod: true, freeShipping: true })).status,
      400,
    );
    failLimiter = true;
    assert.equal((await call("checkout", valid)).status, 503);
    failLimiter = false;
  });

  await t.test("PostgreSQL checkout and inventory", { skip: !connection }, async (db) => {
    const { query, queryOne, closeDatabase } = await import("../src/lib/db.js");
    t.after(closeDatabase);
    const slug = "test-" + id;
    await query(
      `insert into public.products(name,slug,category,is_available,publication_status,price,discount_price)
      values ('Test product',$1,'skincare',true,'published',30,25.50)`,
      [slug],
    );
    const row = await queryOne("select id from public.products where slug=$1", [slug]);
    items[0].productId = visibleId = row!.id;
    // Match the synthetic PostgREST projection to the DB-generated product ID.
    visible = true;
    const stock = async () =>
      (await queryOne("select stock from public.products where slug=$1", [slug]))!.stock;
    const quote = async () => call("checkout/quote", { items });
    const config = { standard: "5.25", minimum: "25.51", freeShipping: true, cod: true };
    await query("select origin_store.adjust_stock($1,1,'opening',$2,true)", [slug, admin]);
    await db.test("configuration gate, discounts, threshold and stale quotes", async () => {
      if (!(await call(delivery)).data) assert.equal((await quote()).error.code, "COD_DISABLED");
      assert.equal((await call(delivery, { ...config, cod: false })).status, 200);
      assert.equal((await quote()).error.code, "COD_DISABLED");
      assert.equal((await call(delivery, config)).status, 200);
      const paid = (await quote()).data;
      assert.equal(paid.total, "30.75");
      assert.equal(paid.discount, "4.50");
      await call(delivery, { ...config, minimum: "25.50" });
      assert.equal(Number((await quote()).data.delivery), 0);
      assert.equal((await call("checkout", attempt(paid.revision))).error.code, "PRICE_CHANGED");
      assert.equal(await stock(), 1);
      visible = false;
      assert.equal((await quote()).status, 409);
      visible = true;
      assert.equal((await call("checkout/quote", { items: [...items, ...items] })).status, 409);
    });

    const first = attempt((await quote()).data.revision);
    const place = () => call("checkout", first);
    await call(delivery, { ...config, cod: false });
    assert.equal((await place()).error.code, "COD_DISABLED");
    await call(delivery, { ...config, minimum: "25.50" });
    const [a, b] = await Promise.all([place(), place()]);
    assert.equal(a.status, 200, JSON.stringify(a));
    assert.equal(a.data.reference, b.data.reference);
    assert.ok(invalidations > 0);
    assert.equal(await stock(), 0);
    assert.equal(
      (await call("checkout", { ...first, customer: { ...customer, city: "Multan" } })).status,
      409,
    );
    const track = async (value: string) => call("checkout/track", { token: value });
    assert.equal((await track(token())).status, 404);
    const receipt = (await track(first.token)).data;
    assert.equal(receipt.reference, a.data.reference);
    assert.doesNotMatch(
      JSON.stringify(receipt),
      /Test Guest|private notes|address|phone|token|email|customer/i,
    );
    const find = async (reference: string) =>
      (await call("admin/orders?status=pending&search=" + reference)).data[0].id;
    const order = "admin/orders/" + (await find(receipt.reference));
    assert.equal((await call(order)).data.phone, "+923001234567");
    assert.equal((await call(order, { status: "delivered" })).status, 409);
    const cancel = () => call(order, { status: "cancelled" });
    const beforeCancel = invalidations;
    assert.deepEqual((await Promise.all([cancel(), cancel()])).map((r) => r.status).sort(), [200, 409]);
    assert.equal(invalidations, beforeCancel + 1);
    assert.equal(await stock(), 1);
    const compete = (phone: string) =>
      call("checkout", { ...attempt(first.revision), customer: { ...customer, phone } });
    const buyers = await Promise.all([compete("03001234568"), compete("03001234569")]);
    assert.deepEqual(buyers.map((r) => r.status).sort(), [200, 409]);
    const sold = "admin/orders/" + (await find(buyers.find((r) => r.status === 200).data.reference));
    await query(
      "update public.products set price=55,discount_price=null,slug=slug||'-new' where id=$1",
      [row!.id],
    );
    assert.equal((await call(sold)).data.items[0].unitPrice, "25.50");
    for (const status of ["confirmed", "processing", "shipped", "delivered"]) {
      assert.equal((await call(sold, { status })).status, 200);
    }
    assert.equal((await call(sold, { status: "cancelled" })).status, 409);
    assert.equal((await call(sold, { status: "returned" })).status, 409);
    assert.equal((await queryOne("select stock from public.products where id=$1", [row!.id]))!.stock, 0);
    const receive = () => call(sold, { status: "returned", received: true });
    const beforeReturn = invalidations;
    assert.equal((await receive()).data.paymentStatus, "collected");
    assert.equal((await receive()).status, 409);
    assert.equal(invalidations, beforeReturn + 1);
    const refund = await call(sold, { status: "refunded" });
    assert.equal(refund.data.paymentStatus, "refunded");
    assert.equal(refund.data.history.length, 7);
    assert.equal((await queryOne("select stock from public.products where id=$1", [row!.id]))!.stock, 1);
    await assert.rejects(query("delete from origin_store.orders"), { code: "42501" });
    await assert.rejects(query("select tracking_hash from origin_store.orders"), { code: "42501" });
  });

  await t.test("excessive automated checkout is throttled", async () => {
    for (let n = 0; n < 12; n++) await call("checkout", {});
    assert.equal((await call("checkout", {})).status, 429);
  });
});

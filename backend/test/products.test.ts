import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { test } from "node:test";

/**
 * Admin product and inventory API tests.
 *
 * Two layers:
 *  1. Always runs: authorization, validation and "database not configured"
 *     behaviour, against loopback fakes for Supabase Auth.
 *  2. Runs only when TEST_DATABASE_URL points at a disposable database that has
 *     been through migrations 001, 003 and 004: real product
 *     and inventory writes, including that stock cannot bypass the history
 *     function.
 *
 * Never point TEST_DATABASE_URL at a real project.
 */

const admin = "11111111-1111-4111-8111-111111111111";

async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return `http://127.0.0.1:${address.port}`;
}

test("admin product API", async (t) => {
  const row = {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Fixture", slug: "fixture", price: 30, storefront_price: 25.5,
    category: "skincare", description: null, image_url: null,
    is_available: true, can_purchase: false, created_at: "2026-01-01",
    // Extra fields deliberately returned by the fake to check the DTO allowlist.
    stock: 300, sku: "private", inventory_movements: [], discount_price: 25.5,
  };
  const upstream = createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url?.startsWith("/rest/v1/products?")) {
      const params = new URL(req.url, "http://localhost").searchParams;
      assert.equal(params.get("is_available"), "eq.true");
      assert.doesNotMatch(params.get("select") ?? "", /stock|sku|discount_price|\*/);
      const ids = params.get("id");
      return res.end(JSON.stringify(ids && !ids.includes(row.id) ? [] : [row]));
    }
    assert.equal(req.url, "/auth/v1/user");
    const bearer = req.headers.authorization ?? "";
    if (bearer !== "Bearer verified") {
      res.statusCode = 401;
      return res.end(JSON.stringify({ message: "invalid" }));
    }
    res.end(JSON.stringify({ id: admin, email: "owner@example.test" }));
  });
  t.after(() => upstream.close());
  const upstreamUrl = await listen(upstream);

  Object.assign(process.env, {
    NODE_ENV: "test",
    SUPABASE_URL: upstreamUrl,
    SUPABASE_PUBLISHABLE_KEY: "test-key",
    ADMIN_USER_ID: admin,
  });
  // Deliberately unset so the first block exercises the 503 path.
  delete process.env.DATABASE_URL;

  const { createApp } = await import("../src/app.js");
  const { env } = await import("../src/config/env.js");
  const server = createServer(createApp());
  t.after(() => server.close());
  const api = await listen(server);

  const call = (path: string, init: RequestInit = {}, token = "verified") =>
    fetch(`${api}${path}`, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        ...(init.headers ?? {}),
      },
    });

  await t.test("public list and detail expose current prices and safe availability", async () => {
    for (const [limit, status] of [[0, "unavailable"], [1, "available"], [300, "available"]] as const) {
      row.stock = limit;
      row.can_purchase = limit > 0;
      const list = await (await fetch(api + "/api/products")).json();
      const detail = await (await fetch(api + "/api/products/fixture")).json();
      assert.deepEqual(list.data, [detail.data]);
      assert.equal(detail.data.availability, status);
      assert.equal(detail.data.isAvailable, limit > 0);
      assert.equal(detail.data.maxQuantity, 10);
      assert.equal(detail.data.price, 25.5);
      assert.equal(detail.data.originalPrice, 30);
      assert.doesNotMatch(JSON.stringify(detail), /"stock"|sku|inventory_movements|discount_price/);
    }
    for (const price of [0, -1, 30, 35]) {
      row.storefront_price = price;
      const { data } = await (await fetch(api + "/api/products/fixture")).json();
      assert.equal(data.price, price === 0 ? 0 : 30);
      assert.equal(data.originalPrice, price === 0 ? 30 : null);
    }
  });

  await t.test("checkout rechecks merged quantities and current prices without client prices", async () => {
    const { validateCheckoutItems } = await import("../src/lib/storefront.js");
    const line = { productId: row.id, quantity: 1 };
    await assert.rejects(validateCheckoutItems([{ ...line, quantity: 10 }, line]), { statusCode: 400 });
    await assert.rejects(validateCheckoutItems([{ ...line, quantity: 11 }]), { statusCode: 400 });
    await assert.rejects(validateCheckoutItems([{ ...line, productId: admin }]), { statusCode: 409 });
    for (const bad of [[], [{ ...line, price: 1 }], [{ ...line, quantity: 1.5 }], [{ ...line, quantity: 0 }]]) {
      await assert.rejects(validateCheckoutItems(bad), { statusCode: 400 });
    }
    row.can_purchase = false;
    await assert.rejects(validateCheckoutItems([line]), { statusCode: 409, message: "Insufficient stock." });
  });

  await t.test("create and edit allow only public Cloudinary image delivery URLs or blank", async () => {
    const { productCreateSchema, productEditSchema } = await import("../src/lib/productInput.js");
    const prefix = "https://res.cloudinary.com/demo/image/upload/";
    const check = (imageUrl: string | null, ok: boolean) => {
      const input = { name: "Test", slug: "test", category: "makeup", price: 10, imageUrl };
      assert.equal(productCreateSchema.safeParse(input).success, ok, String(imageUrl));
      assert.equal(productEditSchema.safeParse({ imageUrl }).success, ok, String(imageUrl));
    };
    for (const value of [null, "", prefix + "v123/face.webp", prefix + "f_auto,q_auto/my%20image.jpg"]) {
      check(value, true);
    }
    for (const value of [
      "https://example.org/x.jpg", prefix, prefix + "../a.jpg", prefix + "%2e%2e/a.jpg",
      prefix + "a.pdf", prefix + "a.png#fragment", prefix + "%ZZ",
      prefix.replace(".com", ".com.example.org") + "a.jpg",
      prefix.replace("res.", "user@res.") + "a.jpg",
      prefix.replace("upload", "fetch") + "https://example.org/a.jpg",
    ]) check(value, false);
  });

  await t.test("every admin route requires a verified admin", async () => {
    for (const [method, path] of [
      ["GET", "/api/admin/products"],
      ["POST", "/api/admin/products"],
      ["GET", "/api/admin/categories"],
      ["GET", `/api/admin/products/${admin}`],
      ["GET", "/api/admin/inventory"],
    ] as const) {
      const body = method === "POST" ? JSON.stringify({}) : undefined;
      const anonymous = await call(path, { method, body }, "");
      assert.equal(anonymous.status, 401, `${method} ${path} without token`);
      const wrongUser = await call(path, { method, body }, "other");
      assert.equal(wrongUser.status, 401, `${method} ${path} with bad token`);
    }
  });

  await t.test("admin product routes report 503 without a database", async () => {
    assert.equal(env.DATABASE_URL, undefined);
    const response = await call("/api/admin/products");
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.error.code, "BACKEND_UNAVAILABLE");
    assert.doesNotMatch(JSON.stringify(body), /password|postgres:|DATABASE_URL/i);
  });

  await t.test("product validation rejects bad input before any query", async () => {
    // With no database configured, a validated request still reaches the 503;
    // invalid ones must fail with 400 first, proving validation ordering.
    env.DATABASE_URL = "postgresql://user:secret@127.0.0.1:1/none";
    try {
      const cases: { body: unknown; field: string }[] = [
        { body: { price: 10, category: "skincare" }, field: "name" },
        { body: { name: "X", slug: "Bad Slug", price: 10, category: "skincare" }, field: "slug" },
        { body: { name: "X", slug: "x", price: 10, category: "fragrance" }, field: "category" },
        { body: { name: "X", slug: "x", price: 10.999, category: "skincare" }, field: "price" },
        { body: { name: "X", slug: "x", price: -1, category: "skincare" }, field: "price" },
        { body: { name: "X", slug: "x", price: 10, category: "skincare", imageUrl: "http://x" }, field: "imageUrl" },
        { body: { name: "X", slug: "x", price: 10, category: "skincare", stock: 5 }, field: "(root)" },
        { body: { name: "X", slug: "x", price: 10, category: "skincare", publicationStatus: "live" }, field: "publicationStatus" },
      ];
      for (const { body, field } of cases) {
        const response = await call("/api/admin/products", {
          method: "POST",
          body: JSON.stringify(body),
        });
        assert.equal(response.status, 400, JSON.stringify(body));
        const payload = await response.json();
        const fields = payload.error.details.map((d: { field: string }) => d.field);
        assert.ok(
          fields.includes(field),
          `expected ${field} in ${JSON.stringify(fields)} for ${JSON.stringify(body)}`
        );
      }

      const badId = await call("/api/admin/products/not-a-uuid");
      assert.equal(badId.status, 400);

      const badPublication = await call(`/api/admin/products/${admin}/publication`, {
        method: "PATCH",
        body: JSON.stringify({ publicationStatus: "live" }),
      });
      assert.equal(badPublication.status, 400);
    } finally {
      env.DATABASE_URL = undefined;
    }
  });

  await t.test("stock adjustments refuse a zero non-opening delta", async () => {
    const response = await call(`/api/admin/products/${admin}/inventory`, {
      method: "POST",
      body: JSON.stringify({ delta: 0, reason: "no change" }),
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.ok(body.error.details.some((d: { field: string }) => d.field === "delta"));
  });

  // ── Layer 2: real database, when one is supplied ──
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  await t.test(
    "product and inventory lifecycle against Postgres",
    { skip: testDatabaseUrl ? false : "TEST_DATABASE_URL not set" },
    async () => {
      env.DATABASE_URL = testDatabaseUrl;
      const { closeDatabase, queryOne } = await import("../src/lib/db.js");
      t.after(closeDatabase);

      const slug = `fixture-${Date.now().toString(36)}`;
      const created = await call("/api/admin/products", {
        method: "POST",
        body: JSON.stringify({
          name: "Fixture Product",
          slug,
          description: "Synthetic",
          price: 30,
          category: "makeup",
          sku: `SKU-${slug}`,
          discountPrice: 25.5,
          benefits: ["One", "Two"],
          ingredients: "Water",
          usageInstructions: "Apply",
          isAvailable: true,
        }),
      });
      assert.equal(created.status, 201);
      const { data: product } = await created.json();
      assert.equal(product.publicationStatus, "draft", "new products start as drafts");
      assert.equal(product.stock, null, "stock is never invented");
      assert.equal(product.discountPrice, 25.5);
      assert.deepEqual(product.benefits, ["One", "Two"]);
      const offer = () => queryOne(
        "select storefront_price::float as price, can_purchase as available from public.products where id=$1",
        [product.id]
      );
      assert.deepEqual(await offer(), { price: 25.5, available: false });

      // Duplicate slug is a conflict, not a 500.
      const duplicate = await call("/api/admin/products", {
        method: "POST",
        body: JSON.stringify({ name: "Again", slug, price: 10, category: "makeup" }),
      });
      assert.equal(duplicate.status, 409);

      const listed = await (await call("/api/admin/products?search=" + slug)).json();
      assert.equal(listed.total, 1);
      assert.equal(listed.data[0].id, product.id);

      const edited = await call(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ price: 31, discountPrice: 28, name: "Fixture Edited" }),
      });
      assert.equal(edited.status, 200);
      const editedBody = await edited.json();
      assert.equal(editedBody.data.price, 31);
      assert.equal(editedBody.data.name, "Fixture Edited");
      assert.equal(editedBody.data.category, "makeup", "untouched fields survive");

      for (const status of ["published", "draft", "archived"] as const) {
        const response = await call(`/api/admin/products/${product.id}/publication`, {
          method: "PATCH",
          body: JSON.stringify({ publicationStatus: status }),
        });
        assert.equal(response.status, 200);
        assert.equal((await response.json()).data.publicationStatus, status);
      }

      // Opening count, then an adjustment.
      const opening = await call(`/api/admin/products/${product.id}/inventory`, {
        method: "POST",
        body: JSON.stringify({ delta: 0, reason: "Physical count", opening: true }),
      });
      assert.equal(opening.status, 201);
      assert.equal((await opening.json()).data.stock, 0);
      assert.deepEqual(await offer(), { price: 28, available: false });

      // A second opening count must be rejected by the database function.
      const secondOpening = await call(`/api/admin/products/${product.id}/inventory`, {
        method: "POST",
        body: JSON.stringify({ delta: 0, reason: "Again", opening: true }),
      });
      assert.equal(secondOpening.status, 400);

      const adjustment = await call(`/api/admin/products/${product.id}/inventory`, {
        method: "POST",
        body: JSON.stringify({ delta: 4, reason: "Restock" }),
      });
      assert.equal(adjustment.status, 201);
      assert.equal((await adjustment.json()).data.stock, 4);
      assert.deepEqual(await offer(), { price: 28, available: true });

      // Even a stale positive availability flag cannot override the private check.
      const { validateCheckoutItems } = await import("../src/lib/storefront.js");
      Object.assign(row, { id: product.id, slug, storefront_price: 28, price: 31, can_purchase: true });
      const pair = { productId: product.id, quantity: 2 };
      // The lifecycle above ended on archived. A stale public read cannot authorize it.
      await assert.rejects(validateCheckoutItems([pair]), { statusCode: 409 });
      const published = await call(`/api/admin/products/${product.id}/publication`, {
        method: "PATCH",
        body: JSON.stringify({ publicationStatus: "published" }),
      });
      assert.equal(published.status, 200);
      assert.deepEqual(await validateCheckoutItems([pair, pair]), [{ slug, quantity: 4, unitPrice: 28 }]);
      await assert.rejects(validateCheckoutItems([pair, pair, pair]), {
        statusCode: 409, message: "Insufficient stock.",
      });

      const history = await (
        await call(`/api/admin/products/${product.id}/inventory`)
      ).json();
      assert.equal(history.total, 2);
      assert.deepEqual(
        history.data.map((m: { kind: string }) => m.kind).sort(),
        ["adjustment", "opening"]
      );
      assert.equal(history.data[0].actorId, admin, "actor comes from the verified token");

      const overview = await (await call("/api/admin/inventory")).json();
      assert.ok(overview.total >= 1);
      assert.ok(overview.data.some((p: { id: string }) => p.id === product.id));
      assert.equal(
        overview.data[0].stock === null || typeof overview.data[0].stock === "number",
        true,
        "uncounted products report null, never an invented number"
      );

      const categories = await (await call("/api/admin/categories")).json();
      assert.deepEqual(
        categories.data.map((c: { slug: string }) => c.slug),
        ["skincare", "haircare", "makeup", "accessories"]
      );
    }
  );
});

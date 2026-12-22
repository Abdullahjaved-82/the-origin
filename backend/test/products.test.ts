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
 *     been through migrations 001, 003, 004 and 005: real product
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
      const { images, ...summary } = detail.data;
      assert.deepEqual(images, []);
      assert.deepEqual(list.data, [summary]);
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

  await t.test("delivery validation and rejection of client-supplied image URLs", async () => {
    const { productCreateSchema, productEditSchema, isCloudinaryImage } = await import("../src/lib/productInput.js");
    const prefix = "https://res.cloudinary.com/demo/image/upload/";
    const check = (imageUrl: string | null, ok: boolean) => {
      const input = { name: "Test", slug: "test", category: "makeup", price: 10, imageUrl };
      assert.equal(productCreateSchema.safeParse(input).success, false);
      assert.equal(productEditSchema.safeParse({ imageUrl }).success, false);
      if (imageUrl) assert.equal(isCloudinaryImage(imageUrl), ok);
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
      ["POST", "/api/admin/images"],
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
        { body: { name: "X", slug: "x", price: 10, category: "skincare", imageUrl: "http://x" }, field: "(root)" },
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
  await t.test("upload validation rejects unsupported, disguised, broken and oversized files", async () => {
    const { default: sharp } = await import("sharp");
    Object.assign(env, { CLOUDINARY_CLOUD_NAME: "test-cloud", CLOUDINARY_API_KEY: "mock-key", CLOUDINARY_API_SECRET: "mock-secret" });
    env.DATABASE_URL = "postgresql://invalid@127.0.0.1:1/none";
    try {
      const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "white" } }).png().toBuffer();
      for (const [type, bytes, expected] of [
        ["image/svg+xml", png, 415], ["image/jpeg", png, 400],
        ["image/png", png.subarray(0, 24), 400], ["image/webp", Buffer.alloc(0), 400],
        ["image/png", Buffer.alloc(4194305), 413],
      ] as const) {
        const res = await call("/api/admin/images", {
          method: "POST", headers: { "content-type": type }, body: new Uint8Array(bytes),
        });
        assert.equal(res.status, expected);
      }
    } finally { env.DATABASE_URL = undefined; }
  });

  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  await t.test(
    "product and inventory lifecycle against Postgres",
    { skip: testDatabaseUrl ? false : "TEST_DATABASE_URL not set" },
    async (lifecycle) => {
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
      await lifecycle.test("only detail exposes saved product information, including without a gallery", async (ctx) => {
        // Exercise the real Upstash client and the admin scan/delete invalidation on loopback.
        const entries = new Map<string, string>();
        const redis = createServer(async (req, res) => {
          let body = "";
          for await (const chunk of req) body += chunk;
          const commands = JSON.parse(body);
          const reply = ([op, key, ...args]: string[]) => {
            switch (op.toLowerCase()) {
              case "get": return { result: entries.get(key) ?? null };
              case "set": entries.set(key, args[0]); return { result: "OK" };
              case "scan": return { result: ["0", [...entries.keys()].filter(k => k.startsWith(args[1].slice(0, -1)))] };
              case "del": return { result: [key, ...args].filter(k => entries.delete(k)).length };
              default: return { error: "Unexpected Redis command" };
            }
          };
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify(Array.isArray(commands[0]) ? commands.map(reply) : reply(commands)));
        });
        const { initCache, closeCache } = await import("../src/lib/cache.js");
        env.UPSTASH_REDIS_REST_URL = await listen(redis);
        env.UPSTASH_REDIS_REST_TOKEN = "local-test";
        initCache();
        ctx.after(async () => {
          await closeCache();
          redis.close();
          delete env.UPSTASH_REDIS_REST_URL;
          delete env.UPSTASH_REDIS_REST_TOKEN;
        });
        const summary = (await (await fetch(api + "/api/products")).json()).data[0];
        const read = async (cache = "MISS") => {
          const response = await fetch(api + "/api/products/" + slug);
          assert.equal(response.headers.get("x-cache"), cache);
          return (await response.json()).data;
        };
        const info = { benefits: ["One", "Two"], ingredients: "Water", usageInstructions: "Apply" };
        for (const key of Object.keys(info)) assert.ok(!(key in summary));
        assert.deepEqual(await read(), { ...summary, ...info, images: [] });
        assert.deepEqual(await read("HIT"), { ...summary, ...info, images: [] });
        const cleared = await call(`/api/admin/products/${product.id}`, {
          method: "PATCH",
          body: JSON.stringify({ benefits: [], ingredients: " ", usageInstructions: "" }),
        });
        assert.equal(cleared.status, 200);
        assert.deepEqual(await read(), {
          ...summary, images: [], benefits: [], ingredients: null, usageInstructions: null,
        });
      });
      assert.deepEqual(await validateCheckoutItems([pair, pair]), [{ slug, quantity: 4, unitPrice: 28 }]);
      await assert.rejects(validateCheckoutItems([pair, pair, pair]), {
        statusCode: 409, message: "Insufficient stock.",
      });

      await lifecycle.test("staged upload, atomic adoption, reorder, conflict, replacement and cleanup retry", async (ctx) => {
        const { v2 } = await import("cloudinary");
        const { default: sharp } = await import("sharp");
        const { cleanImages } = await import("../src/lib/imageUploads.js");
        const { query } = await import("../src/lib/db.js");
        Object.assign(env, { CLOUDINARY_CLOUD_NAME: "test-cloud", CLOUDINARY_API_KEY: "mock-key", CLOUDINARY_API_SECRET: "mock-secret" });
        const destroyed: string[] = [];
        let failUpload: "reject" | "url" | "database" | null = null;
        const logs: unknown[][] = [];
        ctx.mock.method(console, "error", (...args: unknown[]) => logs.push(args));
        let failDestroy = true;
        ctx.mock.method(v2.uploader, "upload", async (file: string, opts: { public_id: string }) => {
          assert.match(file, /^data:image\/webp;base64,/);
          if (failUpload === "reject") throw {
            http_code: 401, message: "Invalid Signature mock-secret", headers: { Authorization: "Bearer mock-token" }, file,
          };
          if (failUpload === "url") return { public_id: opts.public_id, secure_url: "https://invalid.example/mock-secret" };
          if (failUpload === "database") {
            await query("update origin_store.image_uploads set state='retired' where public_id=$1", [opts.public_id]);
          }
          return { public_id: opts.public_id, secure_url: "https://res.cloudinary.com/test-cloud/image/upload/v1/" + opts.public_id + ".webp" };
        });
        ctx.mock.method(v2.uploader, "destroy", async (id: string) => {
          if (failDestroy) throw new Error("transient");
          destroyed.push(id);
          return { result: "ok" };
        });
        async function upload(format: "jpeg" | "png" | "webp") {
          const bytes = await sharp({ create: { width: 6, height: 8, channels: 3, background: "green" } })
            .toFormat(format).toBuffer();
          const result = await call("/api/admin/images", {
            method: "POST", headers: { "content-type": "image/" + format }, body: new Uint8Array(bytes),
          });
          const payload = await result.json();
          assert.doesNotMatch(JSON.stringify(payload), /mock-secret|mock-key/);
          assert.equal(result.status, failUpload === "database" ? 503 : failUpload ? 502 : 201);
          return payload.data;
        }
        const a = await upload("jpeg");
        const b = await upload("png");
        const c = await upload("webp");
        const orphan = await upload("webp");
        const path = "/api/admin/products/" + product.id;
        const read = async () => (await (await call(path)).json()).data;
        const write = (revision: string, ids: string[]) => call(path, { method: "PATCH",
          body: JSON.stringify({ gallery: { revision, images: ids.map(id => ({ id, alt: "View " + id })) } }) });
        const before = await read();
        assert.equal((await write(before.gallery.revision, [a.id, a.id])).status, 400);
        assert.equal((await write(before.gallery.revision, [a.id, b.id])).status, 200);
        assert.equal((await read()).imageUrl, a.url);
        assert.equal((await write(before.gallery.revision, [])).status, 409);
        const first = await read();
        assert.equal((await write(first.gallery.revision, [b.id, a.id])).status, 200);
        const swapped = await read();
        assert.equal(swapped.imageUrl, b.url);
        assert.deepEqual(swapped.gallery.images.map((i: {id: string}) => i.id), [b.id, a.id]);
        for (const failure of ["reject", "url", "database"] as const) {
          failUpload = failure;
          await upload("jpeg");
        }
        assert.ok(!/mock-secret|mock-key|mock-token|authorization|base64/i.test(JSON.stringify(logs)));
        assert.deepEqual(logs.map(entry => entry[1]), [
          { stage: "cloudinary_rejection", httpStatus: 401, reason: "invalid_signature" },
          { stage: "url_validation", reason: "invalid_secure_url" },
          { stage: "database", operation: "persist", reason: "write_failed" },
        ]);
        assert.equal((await write(swapped.gallery.revision, [c.id, admin])).status, 409);
        assert.deepEqual((await read()).gallery, swapped.gallery);
        assert.equal((await write(swapped.gallery.revision, [c.id])).status, 200);
        const detail = await (await fetch(api + "/api/products/" + slug)).json();
        assert.deepEqual(detail.data.images, [{ url: c.url, alt: "View " + c.id }]);
        const replacement = await read();
        assert.equal(replacement.imageUrl, c.url);
        const expire = () => query("update origin_store.image_uploads set cleanup_at=now() where cloud_name='test-cloud' and state <> 'attached'");
        await expire();
        await cleanImages();
        assert.equal(destroyed.length, 0);
        failDestroy = false;
        await expire();
        await cleanImages();
        for (const asset of [a,b,orphan]) assert.ok(destroyed.includes("the-origin/products/" + asset.id));
        assert.ok(!destroyed.includes("the-origin/products/" + c.id));
        assert.equal((await write(replacement.gallery.revision, [])).status, 200);
        assert.equal((await read()).imageUrl, null);
        await expire();
        await cleanImages();
        assert.ok(destroyed.includes("the-origin/products/" + c.id));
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

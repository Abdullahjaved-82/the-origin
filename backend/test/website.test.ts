import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { test } from "node:test";
import { schemas, policySchema } from "../src/lib/websiteInput.js";

test("website fields reject markup, unsafe links, unknown fields and invalid contact details", () => {
  for (const url of [
    "javascript:alert(1)",
    "//other.test",
    "/\\other.test",
    "https://instagram.com.evil.test",
    "https://instagram.com@evil.test",
    "http://instagram.com",
  ]) {
    assert.equal(
      schemas.social.safeParse({ instagram: url, facebook: "", tiktok: "", youtube: "" }).success,
      false,
    );
  }
  const message = { enabled: false, text: "", url: "", label: "" };
  for (const extra of [
    { text: "<img src=x>" },
    { url: "javascript:alert(1)" },
    { password: "no" },
    { enabled: true },
  ]) {
    assert.equal(schemas.announcement.safeParse({ ...message, ...extra }).success, false);
  }
  const contact = {
    name: "",
    phone: "+92 (300) 123-4567",
    email: "owner@example.test",
    whatsapp: "0300 1234567",
    address: "",
    hours: "",
  };
  assert.equal(schemas.contact.parse(contact).whatsapp, "923001234567");
  assert.equal(schemas.contact.safeParse({ ...contact, phone: "1234" }).success, false);
  assert.equal(schemas.contact.safeParse({ ...contact, email: "bad" }).success, false);
  assert.equal(policySchema.safeParse({ title: "Test", body: " ", published: true }).success, false);
});

async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return "http://127.0.0.1:" + address.port;
}
test("website API with loopback Auth and Redis REST doubles", async (t) => {
  const admin = "11111111-1111-4111-8111-111111111111";
  const store = new Map<string, string>();
  const deleted: string[] = [];
  const upstream = createServer(async (req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/auth/v1/user")
      return res.end(
        JSON.stringify({
          id:
            req.headers.authorization === "Bearer owner"
              ? admin
              : "22222222-2222-4222-8222-222222222222",
        }),
      );
    let body = "";
    for await (const chunk of req) body += chunk;
    const commands = JSON.parse(body);
    const respond = ([cmd, k, ...args]: string[]) => {
      let result: string | number | null = null;
      switch (cmd.toLowerCase()) {
        case "set":
          store.set(k, args[0]);
          result = "OK";
          break;
        case "del":
          for (const id of [k, ...args]) {
            deleted.push(id);
            store.delete(id);
          }
          result = 1;
          break;
        case "get":
          result = store.get(k) ?? null;
          break;
        case "eval":
          result = 1;
          break;
      }
      return {
        result:
          req.headers["upstash-encoding"] === "base64" && typeof result === "string"
            ? Buffer.from(result).toString("base64")
            : result,
      };
    };
    res.end(JSON.stringify(Array.isArray(commands[0]) ? commands.map(respond) : respond(commands)));
  });
  t.after(() => upstream.close());
  const url = await listen(upstream);
  const db = process.env.TEST_DATABASE_URL;
  if (db) {
    const config = new URL(db);
    assert.equal(config.hostname, "127.0.0.1");
    assert.equal(config.pathname, "/origin_foundation_test");
    assert.equal(config.username, "origin_api");
    assert.ok(!config.search || config.search === "?sslmode=verify-full");
    process.env.DATABASE_URL = db;
  } else delete process.env.DATABASE_URL;
  Object.assign(process.env, {
    NODE_ENV: "test",
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: "local",
    ADMIN_USER_ID: admin,
    UPSTASH_REDIS_REST_URL: url,
    UPSTASH_REDIS_REST_TOKEN: "test",
    CLOUDINARY_CLOUD_NAME: "website-fixture",
    CLOUDINARY_API_KEY: "mock",
    CLOUDINARY_API_SECRET: "mock",
  });
  const { createApp } = await import("../src/app.js");
  const { initCache, closeCache } = await import("../src/lib/cache.js");
  initCache();
  t.after(closeCache);
  const server = createServer(createApp());
  t.after(() => server.close());
  const api = (await listen(server)) + "/api";
  const endpoint = api + "/admin/website";
  const auth = { authorization: "Bearer owner" };
  const patch = (name: string, value: unknown, revision = "") =>
    fetch(endpoint + "/" + name, {
      method: "PATCH",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ revision, value }),
    });
  const read = async (path = "/website") => {
    const res = await fetch(api + path, { headers: path.startsWith("/admin") ? auth : {} });
    const json = await res.json();
    assert.equal(res.status, 200, json.error?.message);
    return json.data;
  };
  await t.test("admin reads, edits and uploads require an authenticated owner", async () => {
    for (const [suffix, method] of [
      ["", "GET"],
      ["/announcement", "PATCH"],
      ["/images", "POST"],
    ]) {
      assert.equal((await fetch(endpoint + suffix, { method })).status, 401);
      assert.equal(
        (await fetch(endpoint + suffix, { method, headers: { authorization: "Bearer other" } })).status,
        403,
      );
    }
  });
  await t.test(
    "private data, revisions, asset lifecycle and public cache",
    { skip: !db },
    async (ctx) => {
      const { closeDatabase, query } = await import("../src/lib/db.js");
      ctx.after(closeDatabase);
      const initial = await read("/admin/website");
      assert.equal(initial.categories.length, 4);
      const before = await read();
      assert.equal(before.revisions, undefined);
      assert.equal(before.assets, undefined);
      assert.ok(!JSON.stringify(before).includes("published"));
      assert.ok(store.size > 0);
      assert.deepEqual(await read(), before);
      const stale = new Map(store);
      const notice = { enabled: false, text: "Private fixture", url: "", label: "" };
      const competing = await Promise.all([
        patch("announcement", notice, initial.revisions.announcement),
        patch("announcement", notice, initial.revisions.announcement),
      ]);
      assert.deepEqual(competing.map((r) => r.status).sort(), [200, 409]);
      assert.ok(deleted.some((k) => k.includes(":site:")));
      // Model a slow read that refills the old cache key after invalidation.
      for (const [k, v] of stale) store.set(k, v);
      assert.deepEqual((await read()).sections.announcement, { enabled: false });
      assert.equal(
        (
          await patch(
            "footer",
            { description: "Local testing", copyright: "" },
            initial.revisions.footer,
          )
        ).status,
        200,
      );
      assert.equal((await read("/admin/website")).sections.announcement.text, notice.text);
      const preview = { title: "Fixture title", body: "Private draft fixture", published: false };
      const policyUrl = api + "/website/policies/terms";
      const save = async (name: string, value: unknown) => {
        const current = await read("/admin/website");
        const res = await patch(name, value, current.revisions[name]);
        const json = await res.json();
        assert.equal(res.status, 200, json.error?.message);
      };
      await save("terms", preview);
      assert.equal((await fetch(policyUrl)).status, 404);
      assert.doesNotMatch(JSON.stringify(await read()), /Private draft|Fixture title/);
      await save("terms", { ...preview, published: true });
      assert.equal((await read("/website/policies/terms")).body, preview.body);
      assert.equal(
        (await read()).policies.find((p: { slug: string }) => p.slug === "terms").title,
        preview.title,
      );
      await save("terms", preview);
      assert.equal((await fetch(policyUrl)).status, 404);
      assert.ok(deleted.some((k) => k.includes(":terms:")));
      const { v2 } = await import("cloudinary");
      const { default: sharp } = await import("sharp");
      const { cleanImages } = await import("../src/lib/imageUploads.js");
      const destroyed: string[] = [];
      ctx.mock.method(v2.uploader, "upload", async (_: string, o: { public_id: string }) => ({
        public_id: o.public_id,
        secure_url:
          "https://res.cloudinary.com/website-fixture/image/upload/v1/" + o.public_id + ".webp",
      }));
      ctx.mock.method(v2.uploader, "destroy", async (id: string) => {
        destroyed.push(id);
        return { result: "ok" };
      });
      const file = await sharp({ create: { width: 16, height: 16, channels: 3, background: "white" } })
        .png()
        .toBuffer();
      async function upload(path = "/website/images") {
        const res = await fetch(api + "/admin" + path, {
          method: "POST",
          headers: { ...auth, "content-type": "image/png" },
          body: new Uint8Array(file),
        });
        assert.equal(res.status, 201);
        return (await res.json()).data;
      }
      const a = await upload(),
        b = await upload(),
        product = await upload("/images"),
        orphan = await upload();
      const story = {
        enabled: true,
        title: "Test",
        kicker: "",
        paragraphs: "Fixture story",
        philosophy: "",
        label: "",
        url: "",
        image: a.id,
        alt: "Test photo",
      };
      await save("story", story);
      const old = await read("/admin/website");
      for (const image of [product.id, product.url, a.url]) {
        assert.equal((await patch("story", { ...story, image }, old.revisions.story)).status, 400);
      }
      assert.equal((await read()).sections.story.image, a.url);
      const banner = {
        enabled: true,
        title: "Banner",
        emphasis: "",
        description: "",
        desktop: a.id,
        mobile: "",
        alt: "Test",
        label: "",
        url: "",
      };
      await save("lifestyle", banner);
      await save("story", { ...story, image: b.id });
      assert.equal((await read()).sections.story.image, b.url);
      await query("update origin_store.website_uploads set cleanup_at=now() where state<>'attached'");
      await cleanImages();
      assert.deepEqual(destroyed, []);
      await cleanImages(true);
      assert.deepEqual(destroyed, ["the-origin/website/" + orphan.id]);
      await save("story", { ...story, image: "" });
      await save("lifestyle", { ...banner, desktop: "" });
      await query("update origin_store.website_uploads set cleanup_at=now() where state='retired'");
      await cleanImages(true);
      assert.equal(destroyed.length, 3);
      assert.ok(destroyed.every((id) => id.startsWith("the-origin/website/")));
      assert.equal(
        (await query("select id from origin_store.image_uploads where id=$1", [product.id])).length,
        1,
      );
      const [fixture] = await query<{ id: string }>(
        `insert into public.products(name,slug,price,category,is_available,publication_status)
        values ('CMS fixture',$1,10,'makeup',true,'published') returning id`,
        ["website-" + Date.now()],
      );
      const featured = {
        enabled: true,
        title: "Selection",
        description: "",
        products: [fixture.id],
      };
      await save("featured", featured);
      assert.deepEqual((await read()).sections.featured.products, featured.products);
      await query(
        "update public.products set publication_status='draft',is_available=false where id=$1",
        [fixture.id],
      );
      assert.deepEqual((await read()).sections.featured.products, []);
      await closeCache();
      assert.deepEqual((await read()).sections.featured.products, []);
      assert.equal(
        (
          await patch(
            "featured",
            { ...featured, products: [admin] },
            (await read("/admin/website")).revisions.featured,
          )
        ).status,
        400,
      );
    },
  );
});

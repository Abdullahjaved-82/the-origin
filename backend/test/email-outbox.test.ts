import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { receiptEnvelope } from "../src/email/resend.js";
import { example } from "./email-fixture.js";

// Run separately on a new isolated checkout fixture after applying 008.
test("committed checkout and transition outbox", { skip: !process.env.TEST_DATABASE_URL }, async (t) => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/origin_foundation_test");
  assert.equal(url.username, "origin_api");
  assert.ok(!url.search || url.search === "?sslmode=verify-full");
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = url.href;
  process.env.SUPABASE_URL = "http://127.0.0.1:1";
  process.env.SUPABASE_PUBLISHABLE_KEY = "fixture";
  const { query, queryOne, closeDatabase, withTransaction } = await import("../src/lib/db.js");
  const { processOne, expireMail } = await import("../src/email/worker.js");
  t.after(closeDatabase);
  const config = { key: randomBytes(32).toString("hex"), from: "fixture@example.test",
    reply: "care@example.test", admin: "owner@example.test" };
  const slug = "test-" + randomUUID();
  const actor = randomUUID();
  const queue = () => query("select kind,result,attempts,sealed from origin_store.email_outbox order by id");
  assert.deepEqual(await queue(), []);
  await assert.rejects(query("delete from origin_store.email_outbox"), { code: "42501" });
  await query(`insert into public.products(name,slug,category,is_available,publication_status,price,discount_price)
    values ('Cream',$1,'skincare',true,'published',1250,1100.25)`, [slug]);
  await query("select origin_store.adjust_stock($1,10,'opening',$2,true)", [slug, actor]);
  await query(`insert into origin_store.delivery_settings(standard,free_shipping,cod)
    values (150,false,true) on conflict(singleton) do update set standard=150,free_shipping=false,cod=true`);
  const product = await queryOne("select id from public.products where slug=$1", [slug]);
  const items = JSON.stringify([{ productId: product!.id, quantity: 2 }]);
  const token = randomBytes(32).toString("hex");
  const customer = { name: example.name, email: example.email, phone: example.phone,
    address_line1: "Test", city: "Lahore", province_or_territory: "Punjab", notes: "private note" };
  const quote = async () => (await queryOne("select origin_store.checkout_quote($1)->>'revision' as rev", [items]))!.rev;
  let revision = await quote();
  const args = (email: string | null, secret = token) => [randomUUID(), { ...customer, email }, items,
    revision, createHash("sha256").update(secret).digest(), receiptEnvelope(config.key, email, secret)];
  const statement = `with context as materialized (select set_config('origin.receipt_envelope',$6,true))
    select origin_store.submit_checkout($1,$2,$3,$4,$5) as id from context`;
  const first = args(example.email);
  const submit = (input: unknown[]) => queryOne(statement, input);
  await assert.rejects(withTransaction(async client => {
    await client.query(statement, first);
    assert.equal((await queue()).length, 0);
    throw new Error("rollback fixture");
  }), /rollback fixture/);
  assert.equal((await queue()).length, 0);
  const [a,b] = await Promise.all([submit(first), submit(first)]);
  assert.equal(a!.id,b!.id);
  assert.deepEqual((await queue()).map(j => j.kind), ["admin","received"]);
  assert.ok(!JSON.stringify(await queue()).includes(token));
  const update = (id: string, status: string) => query("select origin_store.transition_order($1,$2,false,$3)", [id,status,actor]);
  const transitions = await Promise.allSettled([update(a!.id,"confirmed"),update(a!.id,"confirmed")]);
  assert.equal(transitions.filter(r=>r.status==="fulfilled").length,1);
  for (const state of ["processing","shipped","delivered"]) await update(a!.id,state);
  const cancel = await submit(args(example.email,randomBytes(32).toString("hex")));
  await update(cancel!.id,"cancelled");
  await submit(args(null, randomBytes(32).toString("hex")));
  assert.deepEqual((await queue()).map(j => j.kind), ["admin","received","confirmed","shipped","delivered",
    "admin","received","cancelled","admin"]);
  await query("update public.products set price=2500,discount_price=null where slug=$1",[slug]);
  const requests: {id:string; body:string}[] = [];
  let timeout = true;
  const mock: typeof fetch = async (_, options) => {
    const id = new Headers(options?.headers).get("Idempotency-Key")!;
    const body = String(options?.body);
    requests.push({id,body});
    if (timeout && JSON.parse(body).subject.startsWith("We've")) {
      timeout = false;
      throw new DOMException("fixture","TimeoutError");
    }
    return Response.json({id:randomUUID()});
  };
  const work = () => processOne(config,mock);
  await Promise.all(Array.from({length:5},work));
  assert.equal((await queue()).filter(j=>j.result==="retry").length,1);
  assert.ok(!JSON.stringify(await queue()).includes(token));
  await query("update origin_store.email_outbox set due_at=now() where result='retry'");
  while (await work()) { /* drain fixture */ }
  const jobs = await queue();
  assert.ok(jobs.every(j=>j.result==="sent" && j.sealed===null));
  assert.equal(requests.length,10);
  assert.equal(new Set(requests.map(r=>r.id)).size,9);
  const repeated = requests.filter((r,i)=>requests.findIndex(a=>a.id===r.id)!==i)[0]!;
  assert.ok(repeated.body === requests.find(r=>r.id===repeated.id)!.body);
  const messages = requests.map(r=>JSON.parse(r.body));
  const receipt = messages.find(m=>m.text.includes("/track#"+token));
  assert.ok(receipt);
  assert.ok(receipt.text.includes("2 × PKR 1,100.25") && receipt.text.includes("PKR 299.50"));
  assert.ok(receipt.text.includes("PKR 2,200.50") && receipt.text.includes("PKR 150") && receipt.text.includes("PKR 2,350.50"));
  assert.ok(messages.filter(m=>m.to[0]===config.admin).every(m=>!m.text.includes("/track#") && m.text.includes("private note")));
  assert.ok(messages.filter(m=>m.to[0]===example.email).every(m=>!m.text.includes("private note")));
  assert.equal((await queryOne("select origin_store.tracked_order($1) as id",[first[4]]))!.id,a!.id);
  assert.equal((await queryOne("select stock from public.products where slug=$1",[slug]))!.stock,6);
  assert.equal(await work(),null);

  // The DB's legacy format check is less strict than the checkout API.
  revision = await quote();
  await submit(args("guest@invalid", randomBytes(32).toString("hex")));
  assert.equal((await work())?.result, "sent");
  assert.equal((await work())?.result, "skipped");
  assert.equal(requests.length, 11);
  assert.equal(JSON.parse(requests.at(-1)!.body).to[0], config.admin);

  await submit(args(example.email, randomBytes(32).toString("hex")));
  const rejected = await processOne(config, async () => Response.json({}, {status:422}));
  assert.equal(rejected?.result, "invalid");
  assert.equal((await work())?.result, "sent");
  assert.equal(JSON.parse(requests.at(-1)!.body).to[0], example.email);
  assert.equal(await work(), null);

  // Simulate a worker that died during its last attempt. Never send it again.
  await submit(args(example.email, randomBytes(32).toString("hex")));
  await query(`update origin_store.email_outbox set attempts=6,lease=gen_random_uuid(),
    due_at=now()-interval '1 second' where due_at is not null`);
  await expireMail();
  assert.equal((await queue()).filter(j=>j.result==="failed" && j.sealed===null).length,2);
  assert.equal(await work(), null);
});

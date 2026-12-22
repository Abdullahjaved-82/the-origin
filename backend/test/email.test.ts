import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { configuration, email, receiptEnvelope, sendEmail, unseal } from "../src/email/resend.js";
import { kinds, money, renderEmail } from "../src/email/templates.js";
import { example } from "./email-fixture.js";

const key = randomBytes(32).toString("hex");
const token = randomBytes(32).toString("hex");

test("optional email configuration fails closed, isolates admin and rejects header injection", () => {
  assert.equal(configuration({}), undefined);
  const settings = {
    RESEND_API_KEY: key, EMAIL_FROM: "The Origin <orders@updates.theorigincare.com>",
    EMAIL_REPLY_TO: "care@example.test", ADMIN_NOTIFICATION_EMAIL: "admin@example.test",
  };
  assert.ok(configuration(settings)?.admin);
  assert.equal(configuration({ ...settings, ADMIN_NOTIFICATION_EMAIL: "bad" })?.admin, undefined);
  for (const value of [undefined, null, "", "bad", "me@example.test\nBcc: bad@example.test"]) {
    assert.equal(email(value), undefined);
  }
  assert.equal(configuration({ ...settings, EMAIL_FROM: "other@example.test" }), undefined);
  assert.equal(configuration({ ...settings, EMAIL_REPLY_TO: "a@example.test\r\nInjected" }), undefined);
  const sealed = receiptEnvelope(key, example.email, token);
  assert.ok(sealed && !sealed.includes(token));
  assert.equal(unseal(key, "receipt/" + example.email, sealed), token);
  assert.throws(() => unseal(key, "receipt/other", sealed));
  assert.equal(receiptEnvelope(key, null, token), "");
  assert.equal(receiptEnvelope("bad", example.email, token), "");
  assert.equal(receiptEnvelope(key, "guest@invalid", token), "");
});

test("six HTML and text templates keep private fields and actions separate", () => {
  for (const kind of kinds) {
    const result = renderEmail(kind, { ...example, name: "<b>Guest</b>", notes: "<script>private</script>" },
      "care@example.test", {}, token);
    assert.match(result.html, /&lt;b&gt;Guest/);
    assert.doesNotMatch(result.html, /<script|<b>Guest|javascript:|http:\/\//);
    for (const body of [result.html, result.text]) {
      assert.equal(body.includes("private</script>") || body.includes("private&lt;/script"), kind === "admin");
      assert.equal(body.includes(example.id), kind === "admin");
      assert.equal(body.includes("/track#" + token), kind === "received");
      assert.equal(body.includes("Continue Shopping"), kind === "delivered");
      assert.ok(body.includes("PKR 2,900") && body.includes("Cash on Delivery"));
    }
    if (kind === "received") {
      assert.equal(result.subject, "We've received your order | The Origin #" + example.reference);
      assert.match(result.html, /images\/home\/moisturizer.webp/);
      assert.match(result.text, /awaiting confirmation/);
    }
    if (kind === "admin") {
      assert.equal(result.subject, "New order #" + example.reference + " | Rs. 2,900");
      assert.match(result.text, /3:20\s?pm PKT/i);
    }
  }
  assert.equal(money("123456.50"), "123,456.50");
  const fallback = renderEmail("received", example, "care@example.test");
  assert.doesNotMatch(fallback.html, /\/track/);
});

test("mocked Resend response handling, timeout, quota and bounded retries", async () => {
  process.env.NODE_ENV = "test";
  process.env.SUPABASE_URL = "http://127.0.0.1:1";
  process.env.SUPABASE_PUBLISHABLE_KEY = "fixture";
  delete process.env.DATABASE_URL;
  const { retrySeconds } = await import("../src/email/worker.js");
  for (const [status, name, result] of [
    [200, "", "sent"], [422, "", "invalid"], [401, "", "configuration"],
    [500, "", "retry"], [429, "rate_limit_exceeded", "retry"],
    [429, "daily_quota_exceeded", "quota"], [429, "monthly_quota_exceeded", "quota"],
    [409, "concurrent_idempotent_requests", "retry"], [409, "invalid_idempotent_request", "invalid"],
  ] as const) {
    const outcome = await sendEmail(key, "fixture", "{}", async () =>
      Response.json({ name, id: "fixture" }, { status, headers: { "retry-after": "120" } }));
    assert.equal(outcome.result, result);
    if (name === "rate_limit_exceeded") assert.equal(retrySeconds(1, outcome), 120);
    if (result === "invalid") assert.equal(retrySeconds(1, outcome), null);
  }
  let timed = false;
  const timeout = await sendEmail(key, "fixture", "{}", async (_, init) => {
    timed = !!init?.signal;
    throw new DOMException("Fixture", "TimeoutError");
  });
  assert.ok(timed);
  assert.equal(timeout.result, "retry");
  assert.deepEqual([1,2,3,4,5,6].map(n => retrySeconds(n, timeout)), [30,120,480,1920,7680,null]);
});

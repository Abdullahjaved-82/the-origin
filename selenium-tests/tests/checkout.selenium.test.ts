import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { writeFile } from "node:fs/promises";
import { Builder, By, Key, until, type WebDriver } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";

// This suite creates real fixture orders. Only run with backend/test/browser-fixture.mjs.
const base = "http://127.0.0.1:3300";
let driver: WebDriver;
let reference: string;
async function element(selector: string) {
  const el = await driver.wait(until.elementLocated(By.css(selector)), 15000);
  return driver.wait(until.elementIsVisible(el), 15000);
}
const body = () => driver.findElement(By.css("body")).getText();
async function text(pattern: RegExp) {
  await driver.wait(async () => pattern.test(await body()), 15000, "Expected " + pattern);
}
async function click(selector: string) {
  const el = await element(selector);
  await driver.executeScript("arguments[0].scrollIntoView({block:'center',behavior:'instant'})", el);
  await el.click();
}
async function capture(name: string) {
  if (process.env.CHECKOUT_SHOTS)
    await writeFile(
      process.env.CHECKOUT_SHOTS + "/" + name + ".png",
      await driver.takeScreenshot(),
      "base64",
    );
}

before(async () => {
  assert.equal(process.env.BASE_URL, base);
  const fixture = await fetch("http://127.0.0.1:3301/api/admin/me", {
    headers: { authorization: "Bearer fixture-admin" },
  });
  assert.equal((await fixture.json()).data.email, "fixture@example.test");
  const options = new chrome.Options();
  options.addArguments("--headless=new", "--disable-gpu", "--no-sandbox", "--window-size=1440,1000");
  driver = await new Builder().forBrowser("chrome").setChromeOptions(options).build();
  await (
    driver as unknown as { sendDevToolsCommand: (cmd: string, params: object) => Promise<void> }
  ).sendDevToolsCommand("Emulation.setFocusEmulationEnabled", { enabled: true });
});
after(async () => driver?.quit());

test("private pages redirect guests and verified admins configure delivery", async () => {
  await driver.get(base + "/admin/orders");
  await driver.wait(until.urlContains("/admin/login"), 15000);
  await driver
    .manage()
    .addCookie({ name: "origin-admin-access", value: "fixture-admin", path: "/admin", httpOnly: true });
  await driver.get(base + "/admin/settings/delivery");
  const standard = await element("input[name=standard]");
  await standard.sendKeys(Key.chord(Key.CONTROL, "a"), "52.50");
  for (const [name, enabled] of [
    ["cod", true],
    ["freeShipping", false],
  ] as const) {
    const check = await element("input[name=" + name + "]");
    if ((await check.isSelected()) !== enabled) await click("input[name=" + name + "]");
  }
  await click("main form button");
  await text(/Delivery settings saved/);
});

for (const width of [1440, 390]) {
  test("guest checkout, validation, receipt and tracking at " + width, async () => {
    await (
      driver as unknown as { sendDevToolsCommand: (cmd: string, params: object) => Promise<void> }
    ).sendDevToolsCommand("Emulation.setDeviceMetricsOverride", {
      width,
      height: 900,
      mobile: width < 500,
      deviceScaleFactor: 1,
    });
    await driver.executeScript("localStorage.removeItem('the_origin_cart')");
    await driver.get(base + "/products/daily-hydration-moisturizer");
    // Streaming can attach the product before it is visible or the bag has hydrated.
    const add = await element("main .purchase-row button.shop-action");
    await driver.wait(until.elementIsEnabled(add), 15000);
    assert.equal(await add.getText(), "Add to Bag");
    await driver.executeScript("arguments[0].scrollIntoView({block:'center',behavior:'instant'})", add);
    await add.click();
    await text(/Added to your shopping bag/i);
    await driver.get(base + "/cart");
    await click("main a[href='/checkout']");
    if (width === 390) {
      const toggle = await element("button[aria-controls='quote-details']");
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      assert.match(await toggle.getText(), /Rs\. 1,302\.50/);
      await toggle.click();
      await driver.wait(async () => (await toggle.getAttribute("aria-expanded")) === "true", 5000);
    }
    await text(/Grand total/);
    await capture("checkout-" + width);
    assert.match(await (await element(".grand-total dd")).getText(), /^Rs\. 1,302\.50$/);
    assert.equal(await (await element("button[type=submit]")).getText(), "Place Order — Rs. 1,302.50");
    assert.equal(
      await driver.executeScript("return document.querySelector('main').scrollWidth<=innerWidth"),
      true,
    );
    for (const [name, value] of Object.entries({
      name: "Test Guest",
      phone: "123",
      address_line1: "Test Lane",
      city: "Lahore",
    })) {
      await (await element("#" + name)).sendKeys(value);
    }
    await (
      await element("#province_or_territory")
    )
      .findElement(By.xpath("./option[.='Punjab']"))
      .click();
    await click("main button[type=submit]");
    await text(/Pakistani mobile/);
    assert.notEqual(await driver.executeScript("return localStorage.the_origin_cart"), "[]");
    const phone = await element("#phone");
    await phone.clear();
    await phone.sendKeys("03001234567");
    if (width === 1440) {
      // The API commits, but its response never reaches checkout. Reload must
      // recover via the saved token, even if inventory has changed.
      await driver.executeScript(`
        const original = window.fetch;
        window.fetch = async (...args) => {
          const response = await original(...args);
          if (response.ok && response.url.endsWith("/api/checkout")) {
            window.fetch = original;
            throw new TypeError("Lost response");
          }
          return response;
        };`);
    }
    await click("main button[type=submit]");
    if (width === 1440) {
      await text(/couldn’t confirm/);
      assert.notEqual(await driver.executeScript("return localStorage.the_origin_cart"), "[]");
      await driver.navigate().refresh();
    }
    await driver.wait(until.urlContains("/track#"), 15000);
    await text(/received your order/);
    const receipt = await body();
    reference = receipt.match(/OR-[A-F0-9]{12}/)![0];
    assert.match(receipt, /Daily Hydration Moisturizer/);
    assert.match(receipt, /Rs\. 1,302\.50/);
    assert.match(receipt, /Pending confirmation/);
    assert.match(receipt, /Unpaid/);
    assert.doesNotMatch(receipt, /Test Guest|Test Lane|03001234567/);
    assert.equal(await driver.executeScript("return localStorage.the_origin_cart"), "[]");
    await capture("receipt-" + width);
    await driver.navigate().refresh();
    await text(new RegExp(reference));
    assert.equal((await driver.findElements(By.css(".receipt-check"))).length, 0);
  });
}

test("admin finds the new order and confirms it", async () => {
  await driver.get(base + "/admin/orders?search=" + reference + "&status=pending");
  await click("main a[href^='/admin/orders/']");
  await text(/Test Lane/);
  await (await element("select[name=status]")).findElement(By.css("option[value=confirmed]")).click();
  await click("main form button");
  await text(/Confirmed/);
  await capture("order-admin");
});

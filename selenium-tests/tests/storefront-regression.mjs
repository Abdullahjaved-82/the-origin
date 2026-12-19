// Run with node tests/storefront-regression.mjs against the two-product launch catalogue.
import assert from "node:assert/strict";
import { Builder, By, Key, until } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const options = new chrome.Options().addArguments("--headless=new", "--disable-gpu", "--hide-scrollbars");
const driver = await new Builder().forBrowser("chrome").setChromeOptions(options).build();
const js = (script) => driver.executeScript("return " + script);
const find = async (css) => {
  const el = await driver.wait(until.elementLocated(By.css(css)), 15000);
  return driver.wait(until.elementIsVisible(el), 15000);
};
const visit = async path => {
  await driver.get(base + path);
  await find("main h1");
};
try {
  await driver.sendDevToolsCommand("Emulation.setFocusEmulationEnabled", { enabled: true });
  await driver.sendDevToolsCommand("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  for (const width of [1440, 768, 375, 390]) {
    await driver.sendDevToolsCommand("Emulation.setDeviceMetricsOverride", {
      width, height: 850, mobile: false, deviceScaleFactor: 1,
    });
    await visit("/haircare");
    assert.match(await (await find("main")).getText(), /coming soon/i);
    assert.equal(await js('document.querySelectorAll("main select, main input").length'), 0);
    assert.equal(await js("innerWidth"), width);
    assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"));
    if (width >= 768) {
      const collections = await find('header nav button[aria-expanded="false"]');
      await collections.sendKeys(Key.ENTER);
      await find('header nav button[aria-expanded="true"]');
      await find('header nav a[aria-current="page"][href="/haircare"]');
    } else {
      const open = await find('[aria-label="Open navigation menu"]');
      await open.sendKeys(Key.ENTER);
      await find('[role="dialog"][aria-modal="true"] nav a[aria-current="page"][href="/haircare"]');
      assert.ok(await js('document.querySelector("header").inert'));
      assert.equal(await js('document.querySelectorAll(\'[aria-label="Close navigation menu"]\').length'), 1);
      await driver.wait(() => js('document.activeElement.matches(\'[aria-label="Close navigation menu"]\')'), 3000);
      await driver.actions().sendKeys(Key.TAB).perform();
      assert.ok(await js('!!document.activeElement.closest(\'[role="dialog"]\')'));
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      await driver.wait(() => js('document.activeElement.matches(\'[aria-label="Open navigation menu"]\')'), 3000);
    }
    await visit("/products?search=glow&keep=yes");
    await (await find('[aria-label="Clear search"]')).sendKeys(Key.ENTER);
    for (const reset of [false, true]) {
      if (reset) {
        await (await find('button[aria-haspopup="dialog"]')).sendKeys(Key.ENTER);
        await (await find('[aria-label="Search essentials"]')).sendKeys("zzz-no-match");
        await (await find("dialog[open] .shop-action")).sendKeys(Key.ENTER);
        await find(".shop-message h3");
        assert.equal(await js('document.querySelectorAll("main article").length'), 0);
        const button = await find(".shop-message button");
        assert.equal(await button.getText(), "Clear Filters");
        await button.sendKeys(Key.ENTER);
      }
      await driver.wait(async () => new URL(await driver.getCurrentUrl()).search === "?keep=yes", 5000);
      assert.equal(new URL(await driver.getCurrentUrl()).search, "?keep=yes");
      await driver.navigate().refresh();
      await (await find('button[aria-haspopup="dialog"]')).sendKeys(Key.ENTER);
      assert.equal(await (await find('[aria-label="Search essentials"]')).getAttribute("value"), "");
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      await driver.wait(() => js('!document.querySelector("dialog[open]")'), 3000);
      await find("main article");
    }
    await visit("/products/daily-hydration-moisturizer");
    const assurance = await find(".order-info");
    assert.match(await assurance.getText(), /Track your order/);
    assert.ok(await driver.executeScript("return [...arguments[0].querySelectorAll('span')].every(s=>s.scrollWidth<=s.clientWidth && s.scrollHeight<=s.clientHeight)", assurance));
    assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"));
    assert.ok(await js("[...document.querySelectorAll('.product-copy button,.product-copy summary,.order-info')].every(s=>s.scrollWidth<=s.clientWidth && s.scrollHeight<=s.clientHeight)"));
    console.log(width, "passed");
  }
} finally {
  await driver.quit();
}

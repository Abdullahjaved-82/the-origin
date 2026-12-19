import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { Builder, By, Key, error as wdError, until, type Locator, type WebDriver, type WebElement } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const API_URL = process.env.API_URL ?? "http://localhost:3001";
const SHOT_DIR = process.env.STOREFRONT_SHOTS ?? path.resolve(process.cwd(), "..", "report-assets", "screenshots");
const WAIT_MS = 20_000;

let driver: WebDriver;

// Save a live browser screenshot during test execution.
async function saveShot(name: string) {
  await mkdir(SHOT_DIR, { recursive: true });
  const png = await driver.takeScreenshot();
  await writeFile(path.join(SHOT_DIR, name), png, "base64");
}

// Wait until Next.js streaming finishes swapping out loading fallbacks.
async function waitPageReady() {
  await driver.wait(async () => {
    const state = await driver.executeScript<{ ready: string; text: string }>(
      "return { ready: document.readyState, text: document.body ? document.body.innerText : '' };"
    );
    return (
      state.ready === "complete" &&
      state.text.trim().length > 0 &&
      !state.text.includes("Loading essentials…") &&
      !state.text.includes("Checking access…")
    );
  }, WAIT_MS);
}

// Elements still present in a hidden Suspense template from an earlier page
// must not be counted, so visibility is always part of the assertion.
async function visibleCount(css: string): Promise<number> {
  const els = await driver.findElements(By.css(css));
  let count = 0;
  for (const el of els) {
    if (await el.isDisplayed()) count += 1;
  }
  return count;
}

// Same idea as visibleCount(), but keeps the elements in document order.
async function visibleElements(css: string): Promise<WebElement[]> {
  const els = await driver.findElements(By.css(css));
  const visible: WebElement[] = [];
  for (const el of els) {
    if (await el.isDisplayed()) visible.push(el);
  }
  return visible;
}

// Re-query until an element exists and is actually visible (handles streaming DOM swaps).
async function waitVisible(locator: Locator): Promise<WebElement> {
  let found: WebElement | null = null;
  await driver.wait(async () => {
    try {
      const els = await driver.findElements(locator);
      for (const el of els) {
        if (await el.isDisplayed()) {
          found = el;
          return true;
        }
      }
      return false;
    } catch (err) {
      if (err instanceof wdError.StaleElementReferenceError) return false;
      throw err;
    }
  }, WAIT_MS);
  assert.ok(found, `Element not visible: ${locator}`);
  return found;
}

// The CDP escape hatch exists on the driver at runtime but is not declared in
// the bundled typings, so it is typed here instead of casting at each call.
const cdp = (d: WebDriver): { sendDevToolsCommand: (cmd: string, params?: object) => Promise<unknown> } =>
  d as unknown as { sendDevToolsCommand: (cmd: string, params?: object) => Promise<unknown> };

before(async () => {
  const options = new chrome.Options();
  // Headless by default; set HEADED=1 to watch Chrome live.
  if (process.env.HEADED !== "1") {
    options.addArguments("--headless=new");
  }
  options.addArguments("--window-size=1440,900", "--disable-gpu", "--no-sandbox");
  driver = await new Builder().forBrowser("chrome").setChromeOptions(options).build();
  await driver.manage().setTimeouts({ pageLoad: 30_000, script: 15_000 });

  // Headless Chrome marks the page hidden, so requestAnimationFrame never fires
  // and React never reveals the streamed Suspense content. Focus emulation makes
  // the renderer visible, which lets the streamed page replace its fallback.
  await cdp(driver).sendDevToolsCommand("Emulation.setFocusEmulationEnabled", { enabled: true });

  // Compositor-driven CSS animations do not advance reliably in this headless
  // renderer, leaving animated panels stuck on their first frame (opacity 0).
  // The app disables those same animations under prefers-reduced-motion, so
  // request that instead of racing the animation.
  await cdp(driver).sendDevToolsCommand("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
});

after(async () => {
  await driver?.quit();
});

test("1. Homepage renders brand hero and featured products", async () => {
  await driver.get(`${BASE_URL}/`);
  await waitPageReady();

  assert.match(await driver.getTitle(), /The Origin/i);

  const heroHeading = await waitVisible(By.css("main h1"));
  assert.equal((await heroHeading.getText()).replace(/\s+/g, " "), "Care that feels like you.");

  await driver.wait(async () => (await visibleCount("#collection article")) >= 2, WAIT_MS);
  const cta = await waitVisible(By.css('a[href="#collection"]'));
  assert.equal(await cta.getText(), "Shop the Collection");
  assert.equal(await visibleCount('main a[href="#ritual"]'), 1);
  assert.equal(await visibleCount(".category-tiles a"), 4);
  await saveShot("selenium_browser_01_home.png");
});

test("2. Category navigation and full catalogue page display real products", async () => {
  await driver.get(`${BASE_URL}/`);
  await waitPageReady();

  const collections = await waitVisible(By.css('header nav button[aria-expanded="false"]'));
  await collections.click();
  await waitVisible(By.css('header nav button[aria-expanded="true"]'));
  assert.equal(await visibleCount("#collection-menu a"), 4);
  const skincareLink = await waitVisible(By.css('header nav a[href="/skincare"]'));
  await skincareLink.click();

  await driver.wait(until.urlContains("/skincare"), WAIT_MS);
  await waitPageReady();
  const heading = await waitVisible(By.css("main h1"));
  await driver.wait(until.elementTextContains(heading, "Skincare"), WAIT_MS);

  const skincareText = await driver.findElement(By.css("main")).getText();
  assert.match(skincareText, /Daily Hydration Moisturizer/);
  assert.match(skincareText, /Natural Glow BB Cream/);

  await driver.get(`${BASE_URL}/products`);
  await waitPageReady();
  const catHeading = await waitVisible(By.css("main h1"));
  await driver.wait(until.elementTextIs(catHeading, "Shop All"), WAIT_MS);

  await driver.wait(async () => (await visibleCount("main article")) === 2, WAIT_MS);
});

test("3. Product detail page displays details, breadcrumbs, and related links", async () => {
  await driver.get(`${BASE_URL}/products/daily-hydration-moisturizer`);
  await waitPageReady();

  const title = await waitVisible(By.css("main h1"));
  await driver.wait(until.elementTextContains(title, "Daily Hydration Moisturizer"), WAIT_MS);

  const breadcrumb = await waitVisible(By.css('nav[aria-label="Breadcrumbs"]'));
  // getText() joins the crumb links with newlines, so match across them.
  assert.match(await breadcrumb.getText(), /HOME[\s\S]*SHOP ALL[\s\S]*SKINCARE/i);
  assert.equal(await visibleCount('nav[aria-label="Breadcrumbs"] a[href="/skincare"]'), 1);

  const mainText = await driver.findElement(By.css("main")).getText();
  assert.match(mainText, /Rs\. 1,250/);
  assert.match(mainText, /soft, hydrated skin/i);

  // Navigate to related product from Complementary Essentials.
  const relatedLink = await waitVisible(
    By.css('section[aria-labelledby="related-essentials-heading"] a[href="/products/natural-glow-bb-cream"]')
  );
  // The page sets `scroll-behavior: smooth` globally, so a plain scrollIntoView
  // animates and the click can fire mid-scroll. Scroll instantly and wait for
  // the element to actually sit inside the viewport before clicking.
  await driver.executeScript(
    "arguments[0].scrollIntoView({block:'center', behavior:'instant'});",
    relatedLink
  );
  await driver.wait(async () => driver.executeScript<boolean>(`
    const r = arguments[0].getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight;
  `, relatedLink), WAIT_MS);
  await relatedLink.click();

  await driver.wait(until.urlContains("/products/natural-glow-bb-cream"), WAIT_MS);
  await waitPageReady();
  const nextTitle = await waitVisible(By.css("main h1"));
  await driver.wait(until.elementTextContains(nextTitle, "Natural Glow BB Cream"), WAIT_MS);
});

test("4. Header search routes to filtered catalogue and in-page search updates results", async () => {
  await driver.get(`${BASE_URL}/`);
  await waitPageReady();

  const openSearchBtn = await waitVisible(By.css('button[aria-label="Open search bar"]'));
  await openSearchBtn.click();

  const headerInput = await waitVisible(By.css('input[aria-label="Search collection input"]'));
  await headerInput.sendKeys("glow", Key.RETURN);

  await driver.wait(until.urlContains("/products?search=glow"), WAIT_MS);
  await waitPageReady();
  const listHeading = await waitVisible(By.css("main h1"));
  await driver.wait(until.elementTextIs(listHeading, "Shop All"), WAIT_MS);

  await driver.wait(async () => (await visibleCount("main article")) === 1, WAIT_MS);
  const firstCard = await waitVisible(By.css("main article"));
  assert.match(await firstCard.getText(), /Natural Glow BB Cream/);
  await saveShot("selenium_browser_02_search_glow.png");

  // Clear the active search and confirm both items return.
  const clearBtn = await waitVisible(By.css('button[aria-label="Clear search"]'));
  await clearBtn.click();
  await driver.wait(async () => (await visibleCount("main article")) === 2, WAIT_MS);
});

test("5. Catalogue sorting and availability filter update displayed products", async () => {
  await driver.get(`${BASE_URL}/products`);
  await waitPageReady();

  const sortSelect = await waitVisible(By.css('select[aria-label="Sort products"]'));

  // Price: High to Low -> BB Cream (1450) before Moisturizer (1250).
  await sortSelect.findElement(By.css('option[value="price-desc"]')).click();
  await driver.wait(async () => {
    const cards = await visibleElements("main article h3");
    const names = await Promise.all(cards.map((el) => el.getText()));
    return names[0]?.includes("Natural Glow BB Cream") && names[1]?.includes("Daily Hydration Moisturizer");
  }, WAIT_MS);

  // Price: Low to High -> Moisturizer (1250) before BB Cream (1450).
  await sortSelect.findElement(By.css('option[value="price-asc"]')).click();
  await driver.wait(async () => {
    const cards = await visibleElements("main article h3");
    const names = await Promise.all(cards.map((el) => el.getText()));
    return names[0]?.includes("Daily Hydration Moisturizer") && names[1]?.includes("Natural Glow BB Cream");
  }, WAIT_MS);

  // First verify the unavailable BB cream is present, then exclude it with the stock filter.
  const filter = await waitVisible(By.css('.shop-toolbar button[aria-haspopup="dialog"]'));
  await filter.click();
  const search = await waitVisible(By.css('input[aria-label="Search essentials"]'));
  await search.sendKeys("Natural Glow BB Cream");
  await (await waitVisible(By.css("dialog[open] .shop-action"))).click();
  await driver.wait(async () => (await visibleCount("main article")) === 1, WAIT_MS);
  assert.match(await (await waitVisible(By.css("main article"))).getText(), /Natural Glow BB Cream/);
  await filter.click();
  const inStockBtn = await waitVisible(By.css('dialog[open] input[value="available"]'));
  await inStockBtn.click();
  assert.equal(await inStockBtn.isSelected(), true);
  await (await waitVisible(By.css("dialog[open] .shop-action"))).click();
  const emptyMsg = await waitVisible(By.xpath('//h3[normalize-space()="No essentials found"]'));
  assert.ok(await emptyMsg.isDisplayed());

  // Clearing the query keeps the stock filter and restores only the purchasable item.
  await (await waitVisible(By.css('button[aria-label="Clear search"]'))).click();
  await driver.wait(async () => (await visibleCount("main article")) === 1, WAIT_MS);
  const available = await waitVisible(By.css("main article"));
  assert.match(await available.getText(), /Daily Hydration Moisturizer/);
  assert.equal(await available.findElement(By.css("button")).isEnabled(), true);
});

test("6. Cart empty state and unavailable-product purchase guard work properly", async () => {
  await driver.get(`${BASE_URL}/cart`);
  await waitPageReady();

  const emptyHeading = await waitVisible(By.css("main h1"));
  await driver.wait(until.elementTextContains(emptyHeading, "Your Bag is Empty"), WAIT_MS);

  const exploreBtn = await waitVisible(By.css('main a[href="/products"]'));
  await exploreBtn.click();
  await driver.wait(until.urlMatches(/\/products$/), WAIT_MS);
  await waitPageReady();

  // The two-product regression fixture keeps the BB cream unavailable.
  await driver.get(`${BASE_URL}/products/natural-glow-bb-cream`);
  await waitPageReady();
  const actionBtn = await waitVisible(
    By.xpath('//main//button[contains(normalize-space(), "Temporarily unavailable")]')
  );
  assert.equal(await actionBtn.isEnabled(), false);
});

test("7. Admin route protection, login validation, and invalid-credential rejection", async () => {
  // Unauthenticated access to /admin must redirect to /admin/login.
  await driver.get(`${BASE_URL}/admin`);
  await driver.wait(until.urlContains("/admin/login"), WAIT_MS);
  await waitPageReady();

  const emailInput = await waitVisible(By.id("email"));
  const passwordInput = await waitVisible(By.id("password"));
  const submitBtn = await waitVisible(By.css('button[type="submit"]'));

  // Empty submit triggers native HTML5 validation.
  await submitBtn.click();
  assert.equal(
    await driver.executeScript("return arguments[0].validity.valueMissing", emailInput),
    true
  );

  // Malformed email fails HTML5 type validation.
  await emailInput.sendKeys("not-an-email");
  await passwordInput.sendKeys("WrongPass123!");
  await submitBtn.click();
  assert.equal(
    await driver.executeScript("return arguments[0].validity.typeMismatch", emailInput),
    true
  );

  // Toggle password visibility.
  const toggleBtn = await waitVisible(By.css('button[aria-label="Show password"]'));
  await toggleBtn.click();
  assert.equal(await passwordInput.getAttribute("type"), "text");

  // Real Supabase rejection for valid-format wrong credentials.
  await emailInput.clear();
  await emailInput.sendKeys("invalid-test@example.com");
  await submitBtn.click();

  // Scope alert selector inside form to skip Next.js route announcer.
  const alert = await waitVisible(By.css('form p[role="alert"]'));
  await driver.wait(
    until.elementTextContains(alert, "Check your email and password and try again."),
    WAIT_MS
  );
  await saveShot("selenium_browser_03_admin_login_validation.png");
});

test("8. Responsive mobile menu, custom 404 page, and API slug validation", async () => {
  await driver.manage().window().setRect({ width: 390, height: 844 });
  await driver.get(`${BASE_URL}/`);
  await waitPageReady();

  const menuBtn = await waitVisible(By.css('button[aria-label="Open navigation menu"]'));
  await menuBtn.click();

  await waitVisible(By.css('div[role="dialog"][aria-label="Mobile Navigation"]'));
  await saveShot("selenium_browser_04_mobile_drawer.png");

  // Close drawer with Escape and confirm it unmounts.
  await driver.actions().sendKeys(Key.ESCAPE).perform();
  await driver.wait(
    async () => (await driver.findElements(By.css('div[role="dialog"][aria-label="Mobile Navigation"]'))).length === 0,
    WAIT_MS
  );

  // Custom 404 page check.
  await driver.manage().window().setRect({ width: 1440, height: 900 });
  await driver.get(`${BASE_URL}/nonexistent-route-check`);
  await waitPageReady();
  const notFoundHeading = await waitVisible(By.css("main h1"));
  assert.match(await notFoundHeading.getText(), /Page Not Found/i);

  // Backend API input validation and 404 handling.
  const badSlugRes = await fetch(`${API_URL}/api/products/${encodeURIComponent("BAD SLUG!")}`);
  assert.equal(badSlugRes.status, 400);

  const missingRes = await fetch(`${API_URL}/api/products/nonexistent-slug-check`);
  assert.equal(missingRes.status, 404);
});

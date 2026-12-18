// Reads the real computed colours of the elements named in defect 05 from the
// running site, so the contrast audit is measured rather than assumed.
import { writeFile } from "node:fs/promises";
import { Builder } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";

const options = new chrome.Options();
options.addArguments("--headless=new", "--window-size=1440,900", "--disable-gpu", "--no-sandbox");
const d = await new Builder().forBrowser("chrome").setChromeOptions(options).build();

const cdp = (cmd, params) => d.sendDevToolsCommand(cmd, params);

// Canvas resolves any computed color syntax (rgba, color(), oklab) to RGB.
const SAMPLE = `
const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
function toRgb(css) {
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = '#000';
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return { r, g, b, a: +(a / 255).toFixed(2) };
}
function bgOf(el) {
  let node = el;
  while (node) {
    const bg = getComputedStyle(node).backgroundColor;
    if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
    node = node.parentElement;
  }
  return 'rgb(255, 255, 255)';
}
return arguments[0].map(({ name, sel }) => {
  const el = document.querySelector(sel);
  if (!el) return { name, sel, missing: true };
  const cs = getComputedStyle(el);
  return {
    name, sel,
    sample: (el.innerText || '').trim().slice(0, 48),
    fgRaw: cs.color, bgRaw: bgOf(el),
    fg: toRgb(cs.color), bg: toRgb(bgOf(el)),
    fontSize: cs.fontSize, fontWeight: cs.fontWeight,
  };
});
`;

const TARGETS = {
  "/": [
    { name: "Announcement bar text", sel: "body > div > div:first-child p" },
    { name: "Product card kicker", sel: "main article span.text-text-muted, main article .text-text-muted" },
  ],
  "/products/daily-hydration-moisturizer": [
    { name: "Breadcrumb link", sel: 'nav[aria-label="Breadcrumbs"] a' },
  ],
};

try {
  await cdp("Emulation.setFocusEmulationEnabled", { enabled: true });
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });

  const results = [];
  for (const [path, targets] of Object.entries(TARGETS)) {
    await d.get("http://localhost:3000" + path);
    await d.sleep(3500);
    const rows = await d.executeScript(SAMPLE, targets);
    results.push(...rows);
  }

  console.log(JSON.stringify(results, null, 1));
  await writeFile("../report-assets/logs/contrast_samples.json", JSON.stringify(results, null, 2));
} finally {
  await d.quit();
}

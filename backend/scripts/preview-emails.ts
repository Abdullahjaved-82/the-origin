import { mkdir, readFile, writeFile } from "node:fs/promises";
import { kinds, renderEmail } from "../src/email/templates.js";
import { example } from "../test/email-fixture.js";

const folder = new URL("../email-previews/", import.meta.url);
await mkdir(folder, { recursive: true });
const assets = new Map<string, string>();
for (const file of ["logo-crop.png", "home/moisturizer.webp", "home/bb-cream.webp"]) {
  const bytes = await readFile(new URL("../../public/images/" + file, import.meta.url));
  assets.set("https://www.theorigincare.com/images/" + file,
    "data:image/" + file.split(".").pop() + ";base64," + bytes.toString("base64"));
}
for (const kind of kinds) {
  const message = renderEmail(kind, example, "care@example.test", {}, "0".repeat(64));
  // Offline previews only. Production uses absolute HTTPS assets and live links.
  let html = message.html.replace(/href="[^"]*"/g, 'href="#preview"');
  for (const [url, data] of assets) html = html.replaceAll(url, data);
  await writeFile(new URL(kind + ".html", folder), html);
  await writeFile(new URL(kind + ".txt", folder), message.text);
}
console.info("Six offline previews written to backend/email-previews/");

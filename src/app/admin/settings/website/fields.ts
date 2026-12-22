import { home } from "@/data/hero";
import { policyTitles, type EditorData } from "@/lib/website";

export type Field = {
  key: string;
  label: string;
  limit?: number;
  kind?: string;
  hint?: string;
  fallback?: string;
  required?: boolean;
};
export type Panel = { name: string; label: string; hint: string; fields: Field[] };
const field = (
  key: string,
  label: string,
  limit = 90,
  required = false,
  kind = "text",
  hint = "",
): Field => ({ key, label, limit, kind, required, hint });
const area = (key: string, label: string, limit = 400, required = false) =>
  field(key, label, limit, required, "area");
const photo = (key: string, label: string, hint: string, fallback?: string): Field => ({
  key,
  label,
  hint,
  kind: "photo",
  fallback,
});
const toggle = (key = "enabled", label = "Show this section"): Field => ({
  key,
  label,
  kind: "toggle",
});
const title = field("title", "Heading", 90, true);
const emphasis = field("emphasis", "Italic ending", 60);
const kicker = field("kicker", "Introductory label", 60);
const desc = area("description", "Supporting description");
const link = (key = "url", label = "Link destination", required = false) =>
  field(
    key,
    label,
    500,
    required,
    "text",
    "Use /products, a section such as #ritual, or an HTTPS address.",
  );
const cta = [field("label", "Link label", 48), link()];
const alt = field("alt", "Image alternative text", 180, true);
const step = (prefix: string, n: number): Field[] => [
  field(prefix + "Title", "Step " + n + " heading", 90, true),
  area(prefix + "Copy", "Step " + n + " description", 400, true),
  { key: prefix + "Product", label: "Step " + n + " product", kind: "product" },
  photo(prefix + "Image", "Step " + n + " photo", "Portrait · 800 × 1000 px", home.ritual[n - 1].image),
  field(prefix + "Alt", "Step " + n + " alternative text", 180),
];
export function panels(categories: EditorData["categories"]): Panel[] {
  return [
    {
      name: "announcement",
      label: "Announcement",
      hint: "Show a short message above the store navigation. A destination makes the entire message clickable.",
      fields: [toggle("enabled", "Show announcement"), field("text", "Announcement text", 160), ...cta],
    },
    {
      name: "hero",
      label: "Homepage hero",
      hint: "Keep the headline short. Choose photos with space for text on the left on desktop.",
      fields: [
        kicker,
        title,
        emphasis,
        desc,
        field("primary", "Primary button", 48, true),
        link("primaryUrl", "Primary destination", true),
        field("secondary", "Secondary link", 48),
        link("secondaryUrl", "Secondary destination"),
        photo("desktop", "Desktop image", "Wide · 2560 × 1097 px", home.hero.desktop),
        photo("mobile", "Mobile image", "Portrait · 1280 × 1600 px", home.hero.mobile),
        alt,
      ],
    },
    {
      name: "featured",
      label: "Featured products",
      hint: "Choose up to four published products. Leave the list empty for automatic picks.",
      fields: [
        toggle(),
        title,
        desc,
        { key: "products", label: "Featured products in display order", kind: "order" },
      ],
    },
    {
      name: "categories",
      label: "Shop by category",
      hint: "Change the order and photography. Availability follows the catalogue.",
      fields: [
        toggle(),
        title,
        desc,
        { key: "order", label: "Display order", kind: "order" },
        ...categories.flatMap((c) => [
          photo(
            c.slug,
            c.name + " photo",
            "Portrait · 960 × 1200 px",
            home.categories[c.slug as keyof typeof home.categories],
          ),
          field(c.slug + "Alt", c.name + " alternative text", 180),
        ]),
      ],
    },
    {
      name: "ritual",
      label: "Daily ritual",
      hint: "Each linked product creates one step. When neither product is available, the introduction appears instead.",
      fields: [
        toggle(),
        kicker,
        title,
        emphasis,
        area("intro", "Fallback introduction", 500),
        ...step("one", 1),
        ...step("two", 2),
      ],
    },
    {
      name: "lifestyle",
      label: "Lifestyle banner",
      hint: "Keep the subject on the right. On small screens the desktop photo is used unless you add a mobile crop.",
      fields: [
        toggle(),
        title,
        emphasis,
        desc,
        ...cta,
        photo("desktop", "Desktop image", "Wide · 2400 × 1000 px", home.lifestyle),
        photo("mobile", "Mobile image", "Landscape · 1150 × 1000 px"),
        alt,
      ],
    },
    {
      name: "story",
      label: "Brand story",
      hint: "Separate paragraphs with a blank line. The photo, philosophy and link are optional.",
      fields: [
        toggle(),
        kicker,
        title,
        area("paragraphs", "Story paragraphs", 3000, true),
        area("philosophy", "Brand philosophy", 600),
        photo("image", "Story image", "Portrait · 960 × 1200 px"),
        field("alt", "Image alternative text", 180),
        ...cta,
      ],
    },
    {
      name: "contact",
      label: "Contact information",
      hint: "Only fill in details you want customers to see in the footer. Use a local Pakistani number or include the country code.",
      fields: [
        field("name", "Public business name", 100),
        field("email", "Customer support email", 254, false, "email"),
        field("phone", "Business phone", 32, false, "tel"),
        field("whatsapp", "WhatsApp number", 32, false, "tel"),
        area("address", "Business address", 350),
        field("hours", "Support hours", 150),
      ],
    },
    {
      name: "social",
      label: "Social media",
      hint: "Paste complete HTTPS profile links. Clear a field to hide its icon.",
      fields: ["Instagram", "Facebook", "TikTok", "YouTube"].map((label) =>
        field(label.toLowerCase(), label, 500, false, "url"),
      ),
    },
    {
      name: "footer",
      label: "Footer",
      hint: "Contact details, social profiles and published policies appear automatically. Leave out the copyright year. It updates each year.",
      fields: [
        area("description", "Brand description"),
        field("copyright", "Copyright name or wording", 150),
      ],
    },
    ...Object.entries(policyTitles).map(([name, label]) => ({
      name,
      label,
      hint: "Use plain text with blank lines between paragraphs. Review the preview before publishing. Saving as a draft hides this page and its footer link.",
      fields: [
        field("title", "Policy title", 120, true),
        area("body", "Policy text", 20000),
        toggle("published", "Publish on the storefront"),
      ],
    })),
  ];
}

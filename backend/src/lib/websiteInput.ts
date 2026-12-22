import { z } from "zod";
import { CATEGORY_SLUGS, productIdSchema } from "./productInput.js";

const text = (limit: number, required = false) =>
  z
    .string()
    .trim()
    .min(required ? 1 : 0, "Please complete this field.")
    .max(limit, "Please shorten this text to " + limit + " characters.")
    .refine(
      (v) => !/[<>]/.test(v) && !/\p{Cc}/u.test(v.replace(/[\n\r\t]/g, "")),
      "Use plain text without HTML.",
    );
const title = text(90, true);
const enabled = z.boolean();
const image = z.union([z.uuid(), z.literal("")]);
const linkedProduct = z.union([productIdSchema, z.literal("")]);
const alt = text(180);
const unique = (items: string[]) => new Set(items).size === items.length;

function validLink(value: string, domain?: string) {
  if (!value) return true;
  if (/[\s\\]|^\/\/|%(?:0[ad]|5c)/i.test(value)) return false;
  try {
    const parsed = new URL(value, "https://store.invalid");
    if (!domain && (/^\/(?!\/)/.test(value) || /^#[\w-]+$/.test(value)))
      return parsed.origin === "https://store.invalid";
    return (
      /^https:\/\/[^/]/i.test(value) &&
      parsed.protocol === "https:" &&
      !parsed.username &&
      !parsed.password &&
      (!domain ||
        (!parsed.port && (parsed.hostname === domain || parsed.hostname.endsWith("." + domain))))
    );
  } catch {
    return false;
  }
}
const url = text(500).refine((v) => validLink(v), "Use /path, #section or a complete HTTPS address.");
const social = (domain: string) =>
  text(500).refine((v) => validLink(v, domain), "Use an HTTPS link on " + domain + ".");
const phone = text(32).refine(
  (v) =>
    !v ||
    (/^\+?[\d ()-]+$/.test(v) && /^(?:0\d{9,10}|\+?[1-9]\d{7,14})$/.test(v.replace(/[ ()-]/g, ""))),
  "Enter a Pakistani number or include the international country code.",
);
const cta = { label: text(48), url };
const paired = (v: { label: string; url: string }) => !!v.label === !!v.url;
const pairError = {
  message: "Enter both the link label and destination, or clear both.",
  path: ["url"],
};
const heading = { title, emphasis: text(60) };
const banner = {
  ...heading,
  description: text(400),
  desktop: image,
  mobile: image,
  alt: text(180, true),
};
export const schemas = {
  announcement: z
    .strictObject({ enabled, text: text(160), ...cta })
    .refine((v) => !v.enabled || v.text, {
      message: "Enter announcement text before enabling.",
      path: ["text"],
    })
    .refine((v) => !v.label || v.url, { message: "Add a destination for this label.", path: ["url"] }),
  hero: z
    .strictObject({
      ...banner,
      kicker: text(60),
      primary: text(48, true),
      primaryUrl: url.refine(Boolean, "Enter the main link."),
      secondary: text(48),
      secondaryUrl: url,
    })
    .refine((v) => paired({ label: v.secondary, url: v.secondaryUrl }), {
      ...pairError,
      path: ["secondaryUrl"],
    }),
  featured: z.strictObject({
    enabled,
    title,
    description: text(400),
    products: z.array(productIdSchema).max(4).refine(unique, "Select each product once."),
  }),
  categories: z.strictObject({
    enabled,
    title,
    description: text(400),
    order: z.array(z.enum(CATEGORY_SLUGS)).length(CATEGORY_SLUGS.length).refine(unique),
    skincare: image,
    skincareAlt: alt,
    haircare: image,
    haircareAlt: alt,
    makeup: image,
    makeupAlt: alt,
    accessories: image,
    accessoriesAlt: alt,
  }),
  ritual: z.strictObject({
    enabled,
    ...heading,
    kicker: text(60),
    intro: text(500),
    oneTitle: title,
    oneCopy: text(400, true),
    oneProduct: linkedProduct,
    oneImage: image,
    oneAlt: alt,
    twoTitle: title,
    twoCopy: text(400, true),
    twoProduct: linkedProduct,
    twoImage: image,
    twoAlt: alt,
  }),
  lifestyle: z.strictObject({ enabled, ...banner, ...cta }).refine(paired, pairError),
  story: z
    .strictObject({
      enabled,
      title,
      kicker: text(60),
      paragraphs: text(3000, true),
      philosophy: text(600),
      image,
      alt,
      ...cta,
    })
    .refine(paired, pairError),
  contact: z.strictObject({
    name: text(100),
    email: text(254).refine(
      (v) => !v || z.email().safeParse(v).success,
      "Enter a valid email address.",
    ),
    phone,
    whatsapp: phone.transform((v) => v.replace(/\D/g, "").replace(/^0/, "92")),
    address: text(350),
    hours: text(150),
  }),
  social: z.strictObject({
    instagram: social("instagram.com"),
    facebook: social("facebook.com"),
    tiktok: social("tiktok.com"),
    youtube: social("youtube.com"),
  }),
  footer: z.strictObject({ description: text(400), copyright: text(150) }),
};
export const policySlugs = ["privacy", "terms", "shipping", "returns"] as const;
export const policySchema = z
  .strictObject({ title: text(120, true), body: text(20000), published: z.boolean() })
  .refine((v) => !v.published || v.body, {
    message: "Enter the policy before publishing.",
    path: ["body"],
  });
export const patch = z.strictObject({
  revision: z.union([z.literal(""), z.uuid()]),
  value: z.unknown(),
});
export const slots: Record<string, readonly string[]> = {
  hero: ["desktop", "mobile"],
  categories: CATEGORY_SLUGS,
  ritual: ["oneImage", "twoImage"],
  lifestyle: ["desktop", "mobile"],
  story: ["image"],
};
export type Fields = Record<string, string | boolean | string[]>;
export type Sections = Record<string, Fields>;
export function images(homepage: Sections) {
  return Object.entries(slots).flatMap(([name, keys]) =>
    keys.flatMap((key) => {
      const id = homepage[name]?.[key];
      return typeof id === "string" && z.uuid().safeParse(id).success ? [{ name, key, id }] : [];
    }),
  );
}

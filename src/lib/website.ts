import { home } from "@/data/hero";
import { CATEGORIES } from "@/data/categories";

export const policyTitles = {
  privacy: "Privacy Policy",
  terms: "Terms and Conditions",
  shipping: "Shipping Policy",
  returns: "Return and Refund Policy",
};
export type Option = { id: string; name: string; slug: string };
export const defaultSections = (products: Pick<Option, "id" | "slug">[] = []) => ({
  announcement: { enabled: true, text: home.announcement, url: "", label: "" },
  hero: {
    kicker: home.hero.kicker,
    title: home.hero.title[0],
    emphasis: home.hero.title[1],
    description: home.hero.description,
    primary: home.hero.primary,
    primaryUrl: "#collection",
    secondary: home.hero.secondary,
    secondaryUrl: "#ritual",
    desktop: "",
    mobile: "",
    alt: "The Origin skincare essentials in warm morning light",
  },
  featured: { enabled: true, ...home.featured, products: [] as string[] },
  categories: {
    enabled: true,
    title: "Shop by Category",
    description: "",
    order: CATEGORIES.map((c) => c.slug),
    skincare: "",
    skincareAlt: "",
    haircare: "",
    haircareAlt: "",
    makeup: "",
    makeupAlt: "",
    accessories: "",
    accessoriesAlt: "",
  },
  ritual: {
    enabled: true,
    title: "Your Daily",
    emphasis: "Ritual",
    kicker: "A moment for yourself",
    intro: home.ritualIntro,
    oneTitle: home.ritual[0].title,
    oneCopy: home.ritual[0].copy,
    oneProduct: products.find((p) => p.slug === home.ritual[0].slug)?.id ?? "",
    oneImage: "",
    oneAlt: "",
    twoTitle: home.ritual[1].title,
    twoCopy: home.ritual[1].copy,
    twoProduct: products.find((p) => p.slug === home.ritual[1].slug)?.id ?? "",
    twoImage: "",
    twoAlt: "",
  },
  lifestyle: {
    enabled: true,
    title: "Because You",
    emphasis: "Matter.",
    description: home.lifestyleCopy,
    label: "Explore the collection",
    url: "/products",
    desktop: "",
    mobile: "",
    alt: "A woman applying skincare in the morning sun",
  },
  story: {
    enabled: true,
    kicker: "The Origin",
    title: "Our philosophy",
    paragraphs: home.story,
    philosophy: "",
    image: "",
    alt: "",
    label: "",
    url: "",
  },
  contact: { name: "", email: "", phone: "", whatsapp: "", address: "", hours: "" },
  social: { instagram: "", facebook: "", tiktok: "", youtube: "" },
  footer: {
    description: "Everyday skincare and beauty essentials for a simpler, more personal ritual.",
    copyright: "The Origin. All rights reserved.",
  },
});
export type Website = ReturnType<typeof defaultSections>;
export type PolicyLink = { slug: string; title: string };
export type Policy = PolicyLink & { body: string; updatedAt: string };
export type FieldValues = Record<string, string | boolean | string[]>;
export type EditorData = {
  sections: Record<string, FieldValues>;
  revisions: Record<string, string>;
  dates: Record<string, string>;
  assets: Record<string, string>;
  products: Option[];
  categories: Omit<Option, "id">[];
};
export function resolveSections(
  overrides: Record<string, FieldValues>,
  products?: Pick<Option, "id" | "slug">[],
): Website {
  const defaults = defaultSections(products);
  return Object.fromEntries(
    Object.entries(defaults).map(([name, base]) => [name, { ...base, ...overrides[name] }]),
  ) as Website;
}

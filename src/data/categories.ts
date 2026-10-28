import { Category, CategorySlug } from "@/types";

export const CATEGORIES: Category[] = [
  {
    id: "cat-skincare",
    slug: "skincare",
    name: "Skincare",
    tagline: "A considered beginning for radiant skin",
    description:
      "Formulated for deep hydration, restorative balance, and everyday glow. Featuring our confirmed launch essentials.",
  },
  {
    id: "cat-haircare",
    slug: "haircare",
    name: "Haircare",
    tagline: "Root-to-tip botanical nourishment",
    description:
      "Gentle balancing essentials and restorative textures designed for scalp wellness and natural shine.",
  },
  {
    id: "cat-makeup",
    slug: "makeup",
    name: "Makeup",
    tagline: "Enhance, illuminate, and breathe",
    description:
      "Weightless complexion enhancers and breathable textures that blend seamlessly into your everyday ritual.",
  },
  {
    id: "cat-accessories",
    slug: "accessories",
    name: "Accessories",
    tagline: "Elevated rituals for everyday living",
    description:
      "Thoughtfully designed vanity pieces, silk accents, and self-care tools crafted to enrich your daily routine.",
  },
];

export function getAllCategories(): Category[] {
  return CATEGORIES;
}

export function getCategoryBySlug(slug: string): Category | undefined {
  return CATEGORIES.find(
    (c) => c.slug.toLowerCase() === slug.toLowerCase()
  );
}

export function isValidCategorySlug(slug: string): slug is CategorySlug {
  return CATEGORIES.some((c) => c.slug === slug);
}

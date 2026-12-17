import { NavItem } from "@/types";

export const NAV_ITEMS: NavItem[] = [
  { label: "SKINCARE", href: "/skincare" },
  { label: "HAIRCARE", href: "/haircare" },
  { label: "MAKEUP", href: "/makeup" },
  { label: "ACCESSORIES", href: "/accessories" },
];

export const productMedia = new Map([
  ["daily-hydration-moisturizer", {
    src: "/images/products/daily-hydration-moisturizer.webp",
    alt: "The Origin Daily Hydration Moisturizer 50ml frosted green jar",
    volume: "50ml e 1.76 fl. oz.",
    launch: true,
  }],
  ["natural-glow-bb-cream", {
    src: "/images/products/natural-glow-bb-cream.webp",
    alt: "The Origin Natural Glow BB Cream 30ml SPF 30 matte tube",
    volume: "30ml e 1.01 fl. oz.",
    launch: true,
  }],
  ["radiance-serum", {
    src: "/images/products/radiance-serum-dropper-preview.webp",
    alt: "The Origin Radiance Serum preview bottle with dropper cap",
    volume: "30ml e 1.01 fl. oz.",
    launch: false,
  }],
]);

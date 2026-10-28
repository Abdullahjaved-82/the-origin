import { HeroContent } from "@/types";

/**
 * Editorial hero section content and imagery.
 * Stored in a separate typed data file so the hero image path can be swapped
 * with a Cloudinary URL or another asset without touching UI code.
 */
export const HERO_CONTENT: HeroContent = {
  kicker: "A Ritual That Starts With You",
  title: "Care that feels like you.",
  description: "Thoughtfully chosen essentials for your everyday glow.",
  ctaText: "Explore the Collection",
  ctaHref: "#collection",
  image: {
    src: "/images/hero/hero-skincare-collection.webp",
    alt: "The Origin Skincare Essentials collection arranged on travertine stone with warm natural light",
  },
};

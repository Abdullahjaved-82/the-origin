import type { CategorySlug } from "@/types";

const photo = (name: string) => "/images/home/" + name + ".webp";
export const launchPhotos = {
  moisturizer: photo("moisturizer"),
  bbCream: photo("bb-cream"),
};

export const home = {
  announcement: "The Origin  ·  Because You Matter",
  hero: {
    desktop: photo("hero-desktop"),
    mobile: photo("hero-mobile"),
    kicker: "The Origin",
    title: ["Care that feels", "like you."],
    description: "Everyday essentials, thoughtfully created.",
    primary: "Shop the Collection",
    secondary: "Discover Our Ritual",
  },
  featured: {
    title: "The First Essentials",
    description: "A thoughtful beginning to your everyday ritual.",
  },
  featuredLimit: 4,
  categories: {
    skincare: photo("skincare"),
    haircare: photo("haircare"),
    makeup: photo("makeup"),
    accessories: photo("accessories"),
  } satisfies Record<CategorySlug, string>,
  ritualIntro:
    "Start with a clean face and a little time to yourself. Smooth on your moisturizer, let it settle, then decide whether you feel like adding a hint of colour.",
  ritual: [
    {
      slug: "daily-hydration-moisturizer",
      title: "Hydrate",
      image: launchPhotos.moisturizer,
      copy: "Start with freshly cleansed skin. Smooth on your moisturizer and give it a moment to settle.",
    },
    {
      slug: "natural-glow-bb-cream",
      title: "Finish",
      image: launchPhotos.bbCream,
      copy: "For a hint of colour, blend a little BB cream from the centre of your face outwards.",
    },
  ],
  lifestyle: photo("lifestyle"),
  lifestyleCopy: "Take a quiet moment before the day asks anything of you.",
  story:
    "Beauty should fit into your day. A few essentials you reach for often, a little time at the mirror, and the freedom to keep it simple. That’s what Because You Matter means to us.",
  reviews: [] as { author: string; quote: string; approved: boolean }[],
};

import { launchPhotos } from "./hero";

export const productMedia = new Map([
  [
    "daily-hydration-moisturizer",
    {
      src: launchPhotos.moisturizer,
      alt: "The Origin Daily Hydration Moisturizer 50ml frosted green jar",
      volume: "50ml e 1.76 fl. oz.",
      launch: true,
    },
  ],
  [
    "natural-glow-bb-cream",
    {
      src: launchPhotos.bbCream,
      alt: "The Origin Natural Glow BB Cream tube with a swatch of cream",
      volume: "30ml e 1.01 fl. oz.",
      launch: true,
    },
  ],
  [
    "radiance-serum",
    {
      src: "/images/products/radiance-serum-dropper-preview.webp",
      alt: "The Origin Radiance Serum preview bottle with dropper cap",
      volume: "30ml e 1.01 fl. oz.",
      launch: false,
    },
  ],
]);

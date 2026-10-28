import { Product, NavItem, ProductQueryOptions, PaginatedResult, CategorySlug } from "@/types";

export const NAV_ITEMS: NavItem[] = [
  { label: "SKINCARE", href: "/skincare" },
  { label: "HAIRCARE", href: "/haircare" },
  { label: "MAKEUP", href: "/makeup" },
  { label: "ACCESSORIES", href: "/accessories" },
];

/**
 * 1. The two confirmed launch products and homepage showcase items
 */
const LAUNCH_PRODUCTS: Product[] = [
  {
    id: "daily-hydration-moisturizer",
    name: "Daily Hydration Moisturizer",
    slug: "daily-hydration-moisturizer",
    category: "skincare",
    price: "Rs. 1,250",
    image: {
      src: "/images/products/daily-hydration-moisturizer.webp",
      alt: "The Origin Daily Hydration Moisturizer 50ml frosted green jar",
    },
    status: "available",
    isLaunchProduct: true,
    volume: "50ml e 1.76 fl. oz.",
    description: "Thoughtfully formulated daily moisturizer for supple hydration and everyday balance.",
  },
  {
    id: "natural-glow-bb-cream",
    name: "Natural Glow BB Cream",
    slug: "natural-glow-bb-cream",
    category: "skincare",
    price: "Rs. 1,450",
    image: {
      src: "/images/products/natural-glow-bb-cream.webp",
      alt: "The Origin Natural Glow BB Cream 30ml SPF 30 matte tube",
    },
    status: "available",
    isLaunchProduct: true,
    volume: "30ml e 1.01 fl. oz.",
    description: "Sheer SPF 30 tinted base providing a natural, breathable veil with subtle luminosity.",
  },
  {
    id: "radiance-serum",
    name: "Radiance Serum",
    slug: "radiance-serum",
    category: "skincare",
    price: "Coming soon",
    image: {
      src: "/images/products/radiance-serum-dropper-preview.webp",
      alt: "The Origin Radiance Serum preview bottle with dropper cap",
    },
    status: "coming-soon",
    isComingSoon: true,
    isLaunchProduct: false,
    volume: "30ml e 1.01 fl. oz.",
    description: "Previewed illuminating facial serum designed for deep hydration and radiance.",
  },
];

/**
 * Homepage featured showcase (keeps homepage identical to reference design)
 */
export const FEATURED_PRODUCTS: Product[] = [
  LAUNCH_PRODUCTS[0],
  LAUNCH_PRODUCTS[1],
  {
    ...LAUNCH_PRODUCTS[2],
    name: "Coming Soon", // Matching reference homepage card title exactly
  },
];

/**
 * Helper to generate structured catalogue placeholder entries
 * without inventing real prices, ingredients, or health claims.
 */
function createCatalogueItems(): Product[] {
  const items: Product[] = [...LAUNCH_PRODUCTS];

  // Skincare expansion items (11 more to reach 14 in Skincare)
  const skincareNames = [
    "Gentle Cleansing Balm",
    "Calming Botanical Toner",
    "Restorative Night Elixir",
    "Hydrating Gel Mask",
    "Purifying Mineral Clay",
    "Refreshing Facial Mist",
    "Nourishing Eye Balm",
    "Smoothing Enzyme Polish",
    "Lip Conditioning Butter",
    "Replenishing Treatment Oil",
    "Barrier Support Cream",
  ];

  skincareNames.forEach((name, idx) => {
    const slug = name.toLowerCase().replace(/\s+/g, "-");
    items.push({
      id: `skincare-${idx + 4}`,
      name,
      slug,
      category: "skincare",
      price: "Coming soon",
      image: {
        src: idx % 2 === 0
          ? "/images/products/daily-hydration-moisturizer.webp"
          : "/images/products/radiance-serum-dropper-preview.webp",
        alt: `The Origin ${name} preview`,
      },
      status: "coming-soon",
      isComingSoon: true,
      description: "Catalogue essential in preparation for upcoming release.",
    });
  });

  // Haircare items (13 items)
  const haircareNames = [
    "Botanical Scalp Remedy Oil",
    "Gentle Hydration Shampoo",
    "Nourishing Moisture Conditioner",
    "Restorative Hair Masque",
    "Weightless Leave-In Mist",
    "Scalp Clarifying Rinse",
    "Strengthening Strand Serum",
    "Dry Texture Botanical Spray",
    "Deep Repair Night Treatment",
    "Shine Enhancing Hair Oil",
    "Calming Scalp Exfoliant",
    "Protective Heat Primer",
    "Detangling Botanical Tonic",
  ];

  haircareNames.forEach((name, idx) => {
    const slug = name.toLowerCase().replace(/\s+/g, "-");
    items.push({
      id: `haircare-${idx + 1}`,
      name,
      slug,
      category: "haircare",
      price: "Coming soon",
      image: {
        src: "/images/products/radiance-serum-dropper-preview.webp",
        alt: `The Origin ${name} preview`,
      },
      status: "coming-soon",
      isComingSoon: true,
      description: "Root-to-tip botanical formula in development.",
    });
  });

  // Makeup items (13 items)
  const makeupNames = [
    "Breathable Tinted Complexion Fluid",
    "Mineral Concealer Wand",
    "Hydrating Sheer Lip Oil",
    "Dewy Cream Cheek Tint",
    "Soft Focus Translucent Veil",
    "Luminous Liquid Highlighter",
    "Sculpting Brow Pomade",
    "Conditioning Lash Serum",
    "Neutral Mineral Eye Palette",
    "Nourishing Tinted Lip Butter",
    "Featherweight Setting Spray",
    "Velvet Bronze Balm",
    "Berry Infused Lip Stain",
  ];

  makeupNames.forEach((name, idx) => {
    const slug = name.toLowerCase().replace(/\s+/g, "-");
    items.push({
      id: `makeup-${idx + 1}`,
      name,
      slug,
      category: "makeup",
      price: "Coming soon",
      image: {
        src: idx % 2 === 0
          ? "/images/products/natural-glow-bb-cream.webp"
          : "/images/products/daily-hydration-moisturizer.webp",
        alt: `The Origin ${name} preview`,
      },
      status: "coming-soon",
      isComingSoon: true,
      description: "Weightless mineral texture crafted for effortless glow.",
    });
  });

  // Accessories items (13 items)
  const accessoriesNames = [
    "Travertine Stone Vanity Tray",
    "Mulberry Silk Sleep Headband",
    "Wide Tooth Cellulose Acetate Comb",
    "Natural Linen Travel Pouch",
    "Hand-Carved Facial Sculpting Gua Sha",
    "Organic Cotton Cleansing Cloths",
    "Bamboo Facial Treatment Spatula",
    "Aromatherapy Ceramic Vessel",
    "Silk Ribbon Hair Ties Trio",
    "Warm Stone Vanity Coaster",
    "Pure Linen Cosmetic Roll",
    "Sculpted Brass Mirror",
    "Hand-Woven Sisal Exfoliating Mitt",
  ];

  accessoriesNames.forEach((name, idx) => {
    const slug = name.toLowerCase().replace(/\s+/g, "-");
    items.push({
      id: `accessories-${idx + 1}`,
      name,
      slug,
      category: "accessories",
      price: "Coming soon",
      image: {
        src: idx % 2 === 0
          ? "/images/products/daily-hydration-moisturizer.webp"
          : "/images/products/radiance-serum-dropper-preview.webp",
        alt: `The Origin ${name} preview`,
      },
      status: "coming-soon",
      isComingSoon: true,
      description: "Considered self-care piece crafted for elevated daily rituals.",
    });
  });

  return items;
}

/**
 * Full catalogue dataset supporting 50+ products (53 products total)
 */
export const ALL_PRODUCTS: Product[] = createCatalogueItems();

/**
 * Filterable, sortable, and paginated product query helper.
 * Designed to seamlessly mirror future backend / Supabase API responses.
 */
export function getProducts(options: ProductQueryOptions = {}): PaginatedResult<Product> {
  const {
    category = "all",
    search = "",
    sortBy = "featured",
    status = "all",
    page = 1,
    limit = 12,
  } = options;

  let filtered = [...ALL_PRODUCTS];

  // Category filter
  if (category !== "all") {
    filtered = filtered.filter((p) => p.category === category);
  }

  // Status filter
  if (status !== "all") {
    filtered = filtered.filter((p) => p.status === status);
  }

  // Search filter
  if (search.trim()) {
    const query = search.toLowerCase().trim();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        (p.description && p.description.toLowerCase().includes(query))
    );
  }

  // Sort
  if (sortBy === "featured") {
    // Put launch products first, then alphabetical
    filtered.sort((a, b) => {
      if (a.isLaunchProduct && !b.isLaunchProduct) return -1;
      if (!a.isLaunchProduct && b.isLaunchProduct) return 1;
      return 0;
    });
  } else if (sortBy === "name-asc") {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortBy === "price-asc") {
    filtered.sort((a, b) => {
      const priceA = parseFloat(a.price.replace(/[^\d.]/g, "")) || 0;
      const priceB = parseFloat(b.price.replace(/[^\d.]/g, "")) || 0;
      return priceA - priceB;
    });
  } else if (sortBy === "price-desc") {
    filtered.sort((a, b) => {
      const priceA = parseFloat(a.price.replace(/[^\d.]/g, "")) || 0;
      const priceB = parseFloat(b.price.replace(/[^\d.]/g, "")) || 0;
      return priceB - priceA;
    });
  }

  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const validPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (validPage - 1) * limit;
  const items = filtered.slice(startIndex, startIndex + limit);

  return {
    items,
    total,
    page: validPage,
    limit,
    totalPages,
    hasMore: validPage < totalPages,
  };
}

export function getProductBySlug(slug: string): Product | undefined {
  return ALL_PRODUCTS.find((p) => p.slug === slug || p.id === slug);
}

export function getProductsByCategory(
  category: CategorySlug,
  options: Omit<ProductQueryOptions, "category"> = {}
): PaginatedResult<Product> {
  return getProducts({ ...options, category });
}

export function getLaunchProducts(): Product[] {
  return ALL_PRODUCTS.filter((p) => p.isLaunchProduct);
}

export function getRelatedProducts(currentSlug: string, limit: number = 3): Product[] {
  const current = getProductBySlug(currentSlug);
  if (!current) return [];
  return ALL_PRODUCTS
    .filter((p) => p.slug !== current.slug && p.id !== current.id)
    .sort((a, b) => {
      if (a.category === current.category && b.category !== current.category) return -1;
      if (b.category === current.category && a.category !== current.category) return 1;
      if (a.isLaunchProduct && !b.isLaunchProduct) return -1;
      if (b.isLaunchProduct && !a.isLaunchProduct) return 1;
      return 0;
    })
    .slice(0, limit);
}

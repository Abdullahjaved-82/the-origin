/**
 * MediaImage interface supports:
 * 1. Local relative placeholder paths (e.g. "/images/products/...")
 * 2. Absolute remote CDN URLs (e.g. Cloudinary "https://res.cloudinary.com/...")
 */
export interface MediaImage {
  src: string;
  alt: string;
  width?: number;
  height?: number;
}

export type CategorySlug = "skincare" | "haircare" | "makeup" | "accessories";

export type ProductStatus = "available" | "unavailable";

export interface Category {
  id: string;
  slug: CategorySlug;
  name: string;
  tagline: string;
  description: string;
  itemCount?: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: CategorySlug;
  unitPrice: number;
  originalPrice: number | null;
  maxQuantity: 10;
  image: MediaImage;
  status: ProductStatus;
  images: MediaImage[];
  isLaunchProduct?: boolean;
  volume?: string;
  description?: string;
  benefits?: string[];
  ingredients?: string;
  usageInstructions?: string;
}

export interface ProductQueryOptions {
  category?: CategorySlug | "all";
  search?: string;
  sortBy?: "featured" | "price-asc" | "price-desc" | "name-asc";
  status?: ProductStatus | "all";
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
}

export interface HeroContent {
  kicker: string;
  title: string;
  description: string;
  ctaText: string;
  ctaHref: string;
  image: MediaImage;
}

export interface NavItem {
  label: string;
  href: string;
}

/**
 * Shopping Cart interfaces
 */
export interface CartItem {
  productId: string;
  quantity: number;
}

export interface CartDetailItem {
  product: Product;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CartContextType {
  products: Product[];
  items: CartItem[];
  cartDetails: CartDetailItem[];
  totalCount: number;
  subtotal: number;
  formattedSubtotal: string;
  isLoaded: boolean;
  addItem: (productId: string, quantity?: number) => boolean;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: (removed?: CartDetailItem[]) => void;
}

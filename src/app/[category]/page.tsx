import { Suspense } from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { CategoryFooter } from "@/components/CategoryFooter";
import { CategoryHeader } from "@/components/CategoryHeader";
import { ProductListing } from "@/components/ProductListing";
import { CATEGORIES, getCategoryBySlug, isValidCategorySlug } from "@/data/categories";
import { ALL_PRODUCTS } from "@/data/products";

interface CategoryPageProps {
  params: Promise<{
    category: string;
  }>;
}

/**
 * Pre-render static pages for Skincare, Haircare, Makeup, and Accessories
 */
export function generateStaticParams() {
  return CATEGORIES.map((cat) => ({
    category: cat.slug,
  }));
}

/**
 * Dynamic metadata for each dedicated category page
 */
export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { category: slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    return {
      title: "Category Not Found | The Origin",
    };
  }

  return {
    title: `${category.name} | The Origin Skincare Essentials`,
    description: category.description,
  };
}

/**
 * Elegant fallback skeleton matching The Origin design system
 * for instant App Shell rendering during prerendering and navigation
 */
function CategoryLoadingSkeleton() {
  return (
    <div className="w-full animate-pulse" aria-hidden="true">
      {/* Category Header Skeleton */}
      <div className="w-full bg-canvas-subtle/50 border-b border-border-subtle/80 py-12 sm:py-16 px-4 sm:px-6 lg:px-12">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="h-3.5 w-36 bg-border-subtle/60" />
          <div className="h-10 w-64 bg-border-subtle/80" />
          <div className="h-4 w-80 bg-border-subtle/60" />
        </div>
      </div>

      {/* Product Grid Skeleton */}
      <div className="max-w-7xl mx-auto py-10 sm:py-16 px-4 sm:px-6 lg:px-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="bg-surface-tint/60 border border-border-subtle h-[360px] p-5 flex flex-col justify-between"
            >
              <div className="w-full h-48 bg-[#F2EDE4]/60" />
              <div className="space-y-2 pt-4">
                <div className="h-3 w-16 bg-border-subtle/60" />
                <div className="h-5 w-40 bg-border-subtle/80" />
                <div className="h-4 w-20 bg-border-subtle/60" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Inner component that awaits `params` inside the Suspense boundary.
 * This conforms to Next.js 16.4 Cache Components and Partial Prefetching rules,
 * ensuring the App Shell can prerender and stream instantly without warnings.
 */
async function CategoryContent({ params }: CategoryPageProps) {
  const { category: slug } = await params;

  if (!isValidCategorySlug(slug)) {
    notFound();
  }

  const category = getCategoryBySlug(slug);
  if (!category) {
    notFound();
  }

  // Filter products for this specific category
  const categoryProducts = ALL_PRODUCTS.filter(
    (product) => product.category === category.slug
  );

  return (
    <>
      {/* Category Hero / Title & Breadcrumbs */}
      <CategoryHeader
        category={category}
        totalProducts={categoryProducts.length}
      />

      {/* Reusable Product Listing for this category */}
      <ProductListing
        initialProducts={categoryProducts}
        currentCategory={category.slug}
        showCategoryTabs={false}
        pageSize={12}
      />
    </>
  );
}

/**
 * Root Category Page component:
 * Passes `params` into `CategoryContent` wrapped in `<Suspense>`.
 * Keeps Header, main container, and Footer statically available in the App Shell.
 */
export default function CategoryPage({ params }: CategoryPageProps) {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-text-primary selection:bg-brand-accent/20 selection:text-brand-primary">
      {/* 1. Universal Header & Navigation (Immediate Shell) */}
      <Header />

      {/* 2. Main Category Content Area (Suspense-wrapped per Next.js 16.4 convention) */}
      <main className="flex-1">
        <Suspense fallback={<CategoryLoadingSkeleton />}>
          <CategoryContent params={params} />
        </Suspense>
      </main>

      {/* 3. Category Footer Strip (Immediate Shell) */}
      <CategoryFooter />
    </div>
  );
}

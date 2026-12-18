import { Storefront } from "@/components/Storefront";
import { Suspense } from "react";
import Link from "next/link";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { CategoryFooter } from "@/components/CategoryFooter";
import { CategoryHeader } from "@/components/CategoryHeader";
import { ProductListing } from "@/components/ProductListing";
import { CATEGORIES, getCategoryBySlug, isValidCategorySlug } from "@/data/categories";
import { getProducts } from "@/lib/products";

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
  const categoryProducts = (await getProducts()).filter(
    (product) => product.category === category.slug
  );

  if (!categoryProducts.length) {
    return (
      <section className="bg-canvas px-5 py-14 sm:py-24 text-center">
        <div className="mx-auto max-w-3xl border border-border-subtle bg-canvas-subtle/60 px-6 py-14 sm:py-20">
          <p className="text-xs uppercase tracking-[0.3em] text-brand-accent">Coming Soon</p>
          <h1 className="mt-5 font-serif text-4xl sm:text-6xl text-brand-primary">{category.name}</h1>
          <div aria-hidden="true" className="mx-auto my-6 h-px w-12 bg-brand-accent" />
          <p className="mx-auto max-w-sm text-text-secondary leading-relaxed">
            We’re preparing our first {category.name.toLowerCase()} collection. In the meantime, explore our current essentials.
          </p>
          <Link href="/products" className="mt-8 inline-block bg-brand-primary px-6 py-4 text-xs uppercase tracking-widest text-canvas hover:bg-brand-primary-hover">
            Explore the catalogue
          </Link>
        </div>
      </section>
    );
  }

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
    <Storefront>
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
    </Storefront>
  );
}

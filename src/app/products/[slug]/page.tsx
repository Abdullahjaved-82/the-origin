import { Suspense } from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { CategoryFooter } from "@/components/CategoryFooter";
import { ProductDetail } from "@/components/ProductDetail";
import { ALL_PRODUCTS, getProductBySlug, getRelatedProducts } from "@/data/products";

interface ProductPageProps {
  params: Promise<{
    slug: string;
  }>;
}

/**
 * Pre-render static pages for all catalogue products,
 * especially the confirmed launch products (Moisturizer & BB Cream)
 */
export function generateStaticParams() {
  return ALL_PRODUCTS.map((product) => ({
    slug: product.slug,
  }));
}

/**
 * Dynamic metadata for each individual product page
 */
export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    return {
      title: "Essential Not Found | The Origin",
    };
  }

  return {
    title: `${product.name} | The Origin Skincare Essentials`,
    description:
      product.description ||
      "Thoughtfully chosen essentials for your everyday glow. Because you matter.",
  };
}

/**
 * Elegant loading skeleton conforming to Next.js 16.4 Instant Navigation rules
 */
function ProductDetailSkeleton() {
  return (
    <div className="w-full bg-canvas py-8 sm:py-12 px-4 sm:px-6 lg:px-12 animate-pulse" aria-hidden="true">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Breadcrumb Skeleton */}
        <div className="h-4 w-48 bg-border-subtle/70" />

        {/* Two Column Layout Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
          {/* Image Placeholder */}
          <div className="lg:col-span-7 aspect-square max-h-[560px] bg-[#F2EDE4]/60 border border-border-subtle" />

          {/* Details Placeholder */}
          <div className="lg:col-span-5 space-y-6 pt-4">
            <div className="h-3.5 w-24 bg-border-subtle/80" />
            <div className="h-10 w-80 bg-border-subtle" />
            <div className="h-4 w-32 bg-border-subtle/60" />
            <div className="w-12 h-[1px] bg-border my-4" />
            <div className="h-8 w-28 bg-border-subtle/80" />
            <div className="h-16 w-full bg-border-subtle/50" />
            <div className="h-12 w-full bg-border-subtle" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Inner component that awaits `params` inside the Suspense boundary.
 * Resolves the product and renders the full product details and related pairings.
 */
async function ProductDetailContent({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = getRelatedProducts(product.slug, 3);

  return (
    <ProductDetail
      product={product}
      relatedProducts={relatedProducts}
    />
  );
}

/**
 * Root Product Detail Page:
 * Renders universal Header and Footer into the instant App Shell,
 * with product content streamed inside a Suspense boundary.
 */
export default function ProductPage({ params }: ProductPageProps) {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-text-primary selection:bg-brand-accent/20 selection:text-brand-primary">
      {/* 1. Universal Header */}
      <Header />

      {/* 2. Main Product Content wrapped in Suspense */}
      <main className="flex-1">
        <Suspense fallback={<ProductDetailSkeleton />}>
          <ProductDetailContent params={params} />
        </Suspense>
      </main>

      {/* 3. Category Footer */}
      <CategoryFooter />
    </div>
  );
}

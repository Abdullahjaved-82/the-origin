import { Storefront } from "@/components/Storefront";
import { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { CategoryFooter } from "@/components/CategoryFooter";
import { ProductListing } from "@/components/ProductListing";
import { getProducts } from "@/lib/products";

export const metadata: Metadata = {
  title: "Complete Catalogue | The Origin",
  description:
    "Explore the complete collection of thoughtfully chosen essentials across skincare, haircare, makeup, and accessories.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string | string[] }>;
}) {
  const [products, { search }] = await Promise.all([getProducts(), searchParams]);
  const query = (Array.isArray(search) ? search[0] : search) ?? "";
  return (
    <Storefront>
      {/* Universal Header */}
      <Header />

      <main className="flex-1">
        {/* Catalogue Page Header */}
        <header className="w-full bg-canvas-subtle/50 border-b border-border-subtle/80 py-8 sm:py-16 px-3 sm:px-6 lg:px-12">
          <div className="max-w-7xl mx-auto space-y-4">
            {/* Breadcrumb Navigation */}
            <nav
              aria-label="Breadcrumbs"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tracking-[0.2em] uppercase font-sans text-text-muted"
            >
              <Link
                href="/"
                className="hover:text-brand-accent transition-colors duration-200"
              >
                Home
              </Link>
              <span className="text-border">/</span>
              <span className="text-brand-primary font-medium">Catalogue</span>
            </nav>

            <div className="max-w-3xl space-y-2">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-normal text-brand-primary tracking-tight">
                  The Catalogue
                </h1>
                <span className="bg-surface border border-border-subtle text-text-secondary text-[10px] sm:text-[11px] font-sans px-2.5 py-0.5 rounded-full font-medium">
                  {products.length} Essentials
                </span>
              </div>

              <p className="font-serif italic text-sm sm:text-lg text-text-secondary font-light">
                Everyday rituals crafted with intention.
              </p>

              <p className="text-xs sm:text-base text-text-secondary/90 leading-relaxed font-sans pt-1">
                Explore our launch essentials and upcoming botanical formulations across skincare, haircare, makeup, and accessories.
              </p>
            </div>
          </div>
        </header>

        {/* Complete Product Listing with all category tabs enabled */}
        <ProductListing
          key={query}
          initialSearch={query}
          initialProducts={products}
          currentCategory="all"
          showCategoryTabs={true}
          pageSize={12}
        />
      </main>

      {/* Category Footer Strip */}
      <CategoryFooter />
    </Storefront>
  );
}

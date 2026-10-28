import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { FeaturedProducts } from "@/components/FeaturedProducts";
import { CategoryFooter } from "@/components/CategoryFooter";
import { FEATURED_PRODUCTS } from "@/data/products";
import { HERO_CONTENT } from "@/data/hero";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-text-primary selection:bg-brand-accent/20 selection:text-brand-primary">
      {/* 1. Header with announcement bar and category navigation */}
      <Header />

      {/* Main Content Area */}
      <main className="flex-1">
        {/* 2. Hero Section with externalized data */}
        <Hero content={HERO_CONTENT} />

        {/* 3. Featured Product Section ("The First Essentials") */}
        <FeaturedProducts products={FEATURED_PRODUCTS} />
      </main>

      {/* Category Footer Strip */}
      <CategoryFooter />
    </div>
  );
}

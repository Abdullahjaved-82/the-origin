import { Storefront } from "@/components/Storefront";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { FeaturedProducts } from "@/components/FeaturedProducts";
import { CategoryFooter } from "@/components/CategoryFooter";
import { getProducts } from "@/lib/products";
import { HERO_CONTENT } from "@/data/hero";

export default async function Home() {
  const products = await getProducts();
  return (
    <Storefront>
      {/* 1. Header with announcement bar and category navigation */}
      <Header />

      {/* Main Content Area */}
      <main className="flex-1">
        {/* 2. Hero Section with externalized data */}
        <Hero content={HERO_CONTENT} />

        {/* 3. Featured Product Section ("The First Essentials") */}
        <FeaturedProducts products={products.slice(0, 3)} />
      </main>

      {/* Category Footer Strip */}
      <CategoryFooter />
    </Storefront>
  );
}

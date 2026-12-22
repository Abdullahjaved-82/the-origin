import { cache, Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { CartProvider } from "@/context/CartContext";
import { Bag, Header, LiveBag } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { FeaturedProducts } from "@/components/FeaturedProducts";
import { CategoryFooter } from "@/components/CategoryFooter";
import { getProducts } from "@/lib/products";
import { home } from "@/data/hero";
import {
  CategoryShowcase,
  DailyRitual,
  BrandStory,
  CustomerReviews,
  ShoppingBenefits,
} from "@/components/home/Editorial";
import { Reveals } from "@/components/home/Reveals";
import { SplashGate } from "@/components/SplashGate";
import "./home.css";

// Both streamed regions read the same snapshot. A failed request must never
// reconcile a saved bag against an empty catalogue or mark a category empty.
const getCatalogue = cache(async () => {
  try {
    return await getProducts();
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
});

async function HomeBag() {
  const products = await getCatalogue();
  return products ? (
    <CartProvider products={products}>
      <LiveBag />
    </CartProvider>
  ) : (
    <Bag />
  );
}

async function Collection() {
  const products = await getCatalogue();
  const steps = home.ritual.flatMap((step) => {
    const product = products?.find((p) => p.slug === step.slug);
    return product ? [{ ...step, product }] : [];
  });
  const featured =
    products &&
    [
      ...steps.map((s) => s.product),
      ...products.filter((p) => !steps.some((s) => s.product.id === p.id)),
    ].slice(0, home.featuredLimit);

  return (
    <>
      {products ? (
        <CartProvider products={products}>
          <FeaturedProducts products={featured} />
        </CartProvider>
      ) : (
        <FeaturedProducts products={null} />
      )}
      <CategoryShowcase products={products} />
      <DailyRitual steps={steps} />
      <Reveals />
    </>
  );
}

export default function Home() {
  return (
    <>
      <SplashGate />
      <Header
        bag={
          <Suspense fallback={<Bag />}>
            <HomeBag />
          </Suspense>
        }
      />
      <main className="origin-home">
        <Hero />
        <Suspense
          fallback={
            <>
              <FeaturedProducts />
              <CategoryShowcase products={null} />
              <DailyRitual steps={[]} />
            </>
          }
        >
          <Collection />
        </Suspense>
        <BrandStory />
        <CustomerReviews reviews={home.reviews} />
        <ShoppingBenefits />
      </main>
      <CategoryFooter />
    </>
  );
}

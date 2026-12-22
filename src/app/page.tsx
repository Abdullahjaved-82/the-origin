import { cache, Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { CartProvider } from "@/context/CartContext";
import { Bag, LiveBag } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { FeaturedProducts } from "@/components/FeaturedProducts";
import { Header, Footer } from "@/components/WebsiteChrome";
import { getWebsite } from "@/lib/publicWebsite";
import { resolveSections } from "@/lib/website";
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
import { StoreData } from "@/components/StructuredData";
import { pageMetadata } from "@/lib/seo";
import "./home.css";

export async function generateMetadata() {
  const { content: { hero } } = await getWebsite();
  return pageMetadata({
    path: "/",
    title: "The Origin | Skincare & Makeup in Pakistan",
    description:
      "Shop The Origin skincare and makeup in Pakistan. Discover Daily Hydration Moisturizer and Natural Glow BB Cream with cash on delivery.",
    image: { src: hero.desktop || home.hero.desktop, alt: hero.alt },
  });
}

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
  const [products, { sections }] = await Promise.all([getCatalogue(), getWebsite()]);
  const copy = resolveSections(sections, products ?? []);
  const featured =
    products && copy.featured.products.flatMap((id) => products.filter((p) => p.id === id));
  const launch = home.ritual.flatMap((step) => products?.filter((p) => p.slug === step.slug) ?? []);
  const selection = featured?.length
    ? featured
    : products &&
      [...launch, ...products.filter((p) => !launch.includes(p))].slice(0, home.featuredLimit);
  return (
    <>
      {copy.featured.enabled &&
        (products ? (
          <CartProvider products={products}>
            <FeaturedProducts products={selection} copy={copy.featured} />
          </CartProvider>
        ) : (
          <FeaturedProducts products={null} copy={copy.featured} />
        ))}
      <CategoryShowcase products={products} copy={copy.categories} />
      <DailyRitual products={products} copy={copy.ritual} />
      <Reveals />
    </>
  );
}

async function Editorial() {
  const { content } = await getWebsite();
  return (
    <>
      <Hero content={content} />
      <StoreData content={content} />
      <Suspense
        fallback={content.featured.enabled ? <FeaturedProducts copy={content.featured} /> : null}
      >
        <Collection />
      </Suspense>
      <BrandStory content={content} />
      <CustomerReviews reviews={home.reviews} />
      <ShoppingBenefits />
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
      <main className="origin-home wrap-anywhere">
        <Suspense fallback={<div className="origin-hero" aria-busy="true" />}>
          <Editorial />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

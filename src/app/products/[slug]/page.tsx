import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/ProductDetail";
import { ShopPage } from "@/components/shopping/ShopPage";
import { ProductChat } from "@/components/WebsiteChrome";
import { getProductBySlug, getProducts } from "@/lib/products";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return { title: "Essential Not Found | The Origin" };
  return {
    title: `${product.name} | The Origin Skincare Essentials`,
    description:
      product.description ||
      "Thoughtfully chosen essentials for your everyday glow. Because you matter.",
  };
}

async function Details({ params }: Props) {
  const { slug } = await params;
  const [product, catalogue] = await Promise.all([getProductBySlug(slug), getProducts()]);
  if (!product) notFound();
  const related = catalogue
    .filter((item) => item.id !== product.id && item.category === product.category)
    .slice(0, 3);
  return (
    <>
      <ProductDetail key={product.id} product={product} relatedProducts={related} />
      <Suspense fallback={null}>
        <ProductChat product={{ name: product.name, slug: product.slug }} />
      </Suspense>
    </>
  );
}

export default function ProductPage({ params }: Props) {
  return (
    <ShopPage detail>
      <Details params={params} />
    </ShopPage>
  );
}

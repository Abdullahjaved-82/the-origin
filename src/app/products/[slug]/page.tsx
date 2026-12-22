import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/ProductDetail";
import { ShopPage } from "@/components/shopping/ShopPage";
import { ProductChat } from "@/components/WebsiteChrome";
import { getProductBySlug, getProducts } from "@/lib/products";
import { pageMetadata, productPhotos } from "@/lib/seo";
import { ProductData } from "@/components/StructuredData";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const price = product.unitPrice.toLocaleString("en-PK");
  return pageMetadata({
    path: "/products/" + product.slug,
    title: product.name + " in Pakistan",
    description: `${product.name} — Rs. ${price}. ${product.description?.trim() ||
      "View product photos, current availability and delivery options for Pakistan."}`,
    image: productPhotos(product)[0],
  });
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
      <ProductData product={product} />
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

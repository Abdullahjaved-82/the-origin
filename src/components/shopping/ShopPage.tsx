import { Suspense, type ReactNode } from "react";
import { Storefront } from "../Storefront";
import { Bag, Header as Placeholder } from "../Header";
import { Header, Footer as CategoryFooter } from "../WebsiteChrome";
import { CategoryHeader } from "../CategoryHeader";
import { ProductListing } from "../ProductListing";
import { collectionView } from "@/lib/collectionSeo";
import type { ListingQuery } from "@/lib/listing";
import { CollectionData } from "../StructuredData";
import type { Category } from "@/types";
import "./shop.css";

function ShopSkeleton({ detail }: { detail: boolean }) {
  return (
    <>
      <Placeholder bag={<Bag />} />
      <main className="shopping" role="status">
        <span className="sr-only">Loading essentials…</span>
        {detail ? (
          <div className="product-layout shop-placeholder">
            <div />
            <div />
          </div>
        ) : (
          <div className="shop-placeholder">
            <div className="heading-placeholder" />
            <div className="shop-grid" data-columns="2">
              <div />
              <div />
            </div>
          </div>
        )}
      </main>
    </>
  );
}

export function ShopPage({ children, detail = false }: { children: ReactNode; detail?: boolean }) {
  return (
    <Suspense fallback={<ShopSkeleton detail={detail} />}>
      <Storefront>
        <Header />
        <main className="shopping">{children}</main>
        <CategoryFooter chat={!detail} />
      </Storefront>
    </Suspense>
  );
}

export async function Collection({ category, searchParams }: {
  category?: Category;
  searchParams: Promise<ListingQuery>;
}) {
  const { products, visible } = await collectionView(searchParams, category);
  return (
    <>
      <CategoryHeader category={category} empty={!products.length} />
      {visible.length > 0 && <CollectionData category={category} products={visible} />}
      {products.length > 0 && <ProductListing products={products} category={category?.slug} />}
    </>
  );
}

import { Suspense, type ReactNode } from "react";
import { Storefront } from "../Storefront";
import { Bag, Header as Placeholder } from "../Header";
import { Header, Footer as CategoryFooter } from "../WebsiteChrome";
import { CategoryHeader } from "../CategoryHeader";
import { ProductListing } from "../ProductListing";
import { getProducts } from "@/lib/products";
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

export async function Collection({ category }: { category?: Category }) {
  const catalogue = await getProducts();
  const products = category ? catalogue.filter((item) => item.category === category.slug) : catalogue;
  return (
    <>
      <CategoryHeader category={category} empty={!products.length} />
      {products.length > 0 && <ProductListing products={products} category={category?.slug} />}
    </>
  );
}

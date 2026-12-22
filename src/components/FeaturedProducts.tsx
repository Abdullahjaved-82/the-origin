import Link from "next/link";
import type { Product } from "@/types";
import { ProductCard } from "./ProductCard";
import { home } from "@/data/hero";
import { ListEvents } from "./StoreAnalytics";

export function FeaturedProducts({
  products,
  copy = home.featured,
}: {
  products?: Product[] | null;
  copy?: typeof home.featured;
}) {
  return (
    <section id="collection" className="home-wrap home-section" aria-labelledby="essentials-heading">
      <div className="home-title">
        <h2 id="essentials-heading">{copy.title}</h2>
        <p>{copy.description}</p>
      </div>
      {products === undefined ? (
        <div role="status" className="essential-pair loading-pair">
          <span className="sr-only">Loading essentials…</span>
        </div>
      ) : products === null ? (
        <div role="alert" className="text-center">
          <p>We couldn’t load the collection.</p>
          <form action="/#collection">
            <button className="ink-link">Try again</button>
          </form>
        </div>
      ) : products.length ? (
        <div className="essential-pair" data-product-list="featured">
          <ListEvents list="featured" products={products} />
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <p className="text-center">Our collection is currently empty. Please check back soon.</p>
      )}
      {products !== null && (
        <div className="all-products">
          <Link className="ink-link" href="/products">
            Shop all products <span aria-hidden>→</span>
          </Link>
        </div>
      )}
    </section>
  );
}

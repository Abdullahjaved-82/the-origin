import type { Product } from "@/types";
import { ProductCard } from "../ProductCard";
import { ListEvents } from "../StoreAnalytics";
import "./card.css";

export function ProductGrid({ products, related = false }: { products: Product[]; related?: boolean }) {
  const count = Math.min(products.length, 4);
  const sizes = [
    "",
    "(max-width: 500px) 91vw, 410px",
    "(max-width: 1030px) 44vw, 445px",
    "(max-width: 699px) 45vw, (max-width: 1280px) 29vw, 365px",
    "(max-width: 699px) 45vw, (max-width: 1099px) 29vw, (max-width: 1470px) 21vw, 316px",
  ];
  return (
    <div className="shop-grid" data-columns={count} data-product-list={related ? "related" : "catalogue"}>
      <ListEvents list={related ? "related" : "catalogue"} products={products} />
      {products.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          sizes={sizes[count]}
          eager={!related && index < 2}
        />
      ))}
    </div>
  );
}

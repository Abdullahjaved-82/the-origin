import { getCategoryBySlug } from "@/data/categories";
import type { Product } from "@/types";
import { Breadcrumbs } from "./CategoryHeader";
import { ProductPrice } from "./ProductOffer";
import { ProductGrid } from "./shopping/ProductGrid";
import { Gallery } from "./shopping/Gallery";
import { Purchase } from "./shopping/Purchase";
import "./shopping/detail.css";

function Information({ product }: { product: Product }) {
  const sections = [
    { title: "Product Details", content: product.volume },
    {
      title: "Benefits",
      content: product.benefits?.length ? (
        <ul>
          {product.benefits.map((text, i) => (
            <li key={i}>{text}</li>
          ))}
        </ul>
      ) : null,
    },
    { title: "Ingredients", content: product.ingredients },
    { title: "How to Use", content: product.usageInstructions },
    {
      title: "Delivery",
      content:
        "Enter your address in Pakistan at checkout to review the delivery charge and final total before placing your order.",
    },
  ];
  return (
    <div className="product-info">
      {sections.map(({ title, content }) =>
        content ? (
          <details key={title}>
            <summary>{title}</summary>
            <div>{content}</div>
          </details>
        ) : null,
      )}
    </div>
  );
}

export function ProductDetail({
  product,
  relatedProducts,
}: {
  product: Product;
  relatedProducts: Product[];
}) {
  const category = getCategoryBySlug(product.category)!;
  return (
    <>
      <article className="product-layout">
        <Gallery product={product} />
        <div className="product-copy">
          <Breadcrumbs category={category} product />
          <h1>{product.name}</h1>
          <div className="product-price">
            <ProductPrice product={product} />
          </div>
          {product.description && <p className="product-description">{product.description}</p>}
          <Purchase product={product} />
          <div className="order-info">
            <svg
              aria-hidden="true"
              width="23"
              height="23"
              viewBox="0 0 24 24"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.3"
              strokeLinejoin="round"
            >
              <path d="M3 7l9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5M12 12v10M7 5l9 5" />
            </svg>
            <span>Track your order with the private link on your confirmation page.</span>
          </div>
          <Information product={product} />
        </div>
      </article>
      {relatedProducts.length > 0 && (
        <section className="related-products" aria-labelledby="related-essentials-heading">
          <h2 id="related-essentials-heading" className="related-heading">
            Complete Your <em>Ritual</em>
          </h2>
          <ProductGrid products={relatedProducts} related />
        </section>
      )}
    </>
  );
}

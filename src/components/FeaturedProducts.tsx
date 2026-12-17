import { Product } from "@/types";
import { ProductCard } from "@/components/ProductCard";

interface FeaturedProductsProps {
  products: Product[];
}

export function FeaturedProducts({ products }: FeaturedProductsProps) {
  return (
    <section
      id="collection"
      className="w-full py-16 sm:py-24 bg-canvas px-4 sm:px-6 lg:px-12"
      aria-labelledby="essentials-heading"
    >
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="text-center mb-12 sm:mb-16 space-y-2">
          <h2
            id="essentials-heading"
            className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-brand-primary tracking-tight"
          >
            The First Essentials
          </h2>
          <p className="font-serif italic text-base sm:text-lg text-text-secondary font-light">
            A considered beginning.
          </p>
        </div>

        {products.length === 0 && <p className="text-center">No essentials available yet.</p>}
        <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 ${products.length === 3 ? "lg:grid-cols-3" : "max-w-4xl mx-auto"}`}>
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}

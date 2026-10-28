import Link from "next/link";
import { Category } from "@/types";

interface CategoryHeaderProps {
  category: Category;
  totalProducts?: number;
}

export function CategoryHeader({ category, totalProducts }: CategoryHeaderProps) {
  return (
    <header className="w-full bg-canvas-subtle/50 border-b border-border-subtle/80 py-8 sm:py-16 px-3 sm:px-6 lg:px-12">
      <div className="max-w-7xl mx-auto">
        {/* Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumbs"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tracking-[0.2em] uppercase font-sans text-text-muted mb-4 sm:mb-6"
        >
          <Link
            href="/"
            className="hover:text-brand-accent transition-colors duration-200"
          >
            Home
          </Link>
          <span className="text-border">/</span>
          <Link
            href="/products"
            className="hover:text-brand-accent transition-colors duration-200"
          >
            Catalogue
          </Link>
          <span className="text-border">/</span>
          <span className="text-brand-primary font-medium">{category.name}</span>
        </nav>

        {/* Category Heading & Description */}
        <div className="max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-normal text-brand-primary tracking-tight">
              {category.name}
            </h1>
            {typeof totalProducts === "number" && (
              <span className="bg-surface border border-border-subtle text-text-secondary text-[10px] sm:text-[11px] font-sans px-2.5 py-0.5 rounded-full font-medium">
                {totalProducts} {totalProducts === 1 ? "Essential" : "Essentials"}
              </span>
            )}
          </div>

          <p className="font-serif italic text-sm sm:text-lg text-text-secondary font-light">
            {category.tagline}
          </p>

          <p className="text-xs sm:text-base text-text-secondary/90 leading-relaxed font-sans pt-1">
            {category.description}
          </p>
        </div>
      </div>
    </header>
  );
}

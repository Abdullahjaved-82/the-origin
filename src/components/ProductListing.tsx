"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import { Product, CategorySlug } from "@/types";
import { ProductCard } from "@/components/ProductCard";
import { CATEGORIES } from "@/data/categories";

interface ProductListingProps {
  initialProducts: Product[];
  currentCategory?: CategorySlug | "all";
  showCategoryTabs?: boolean;
  pageSize?: number;
}

const emptySubscribe = () => () => {};

function getSearchSnapshot() {
  if (typeof window !== "undefined") {
    return new URLSearchParams(window.location.search).get("search") || "";
  }
  return "";
}

export function ProductListing({
  initialProducts,
  currentCategory = "all",
  showCategoryTabs = true,
  pageSize = 12,
}: ProductListingProps) {
  // State
  const [selectedCategory, setSelectedCategory] = useState<CategorySlug | "all">(
    currentCategory
  );

  // Sync search param from URL without cascading effect
  const urlSearchQuery = useSyncExternalStore(emptySubscribe, getSearchSnapshot, () => "");
  const [userInputSearch, setUserInputSearch] = useState<string | null>(null);
  const searchQuery = userInputSearch !== null ? userInputSearch : urlSearchQuery;

  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "name-asc">(
    "featured"
  );
  const [statusFilter, setStatusFilter] = useState<"all" | "available" | "coming-soon">("all");
  const [currentPage, setCurrentPage] = useState(1);

  // Filter & Sort Logic
  const filteredProducts = useMemo(() => {
    let result = [...initialProducts];

    // Category filter
    if (selectedCategory !== "all") {
      result = result.filter((p) => p.category === selectedCategory);
    }

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter((p) => p.status === statusFilter);
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.description && p.description.toLowerCase().includes(q))
      );
    }

    // Sorting
    if (sortBy === "featured") {
      result.sort((a, b) => {
        if (a.isLaunchProduct && !b.isLaunchProduct) return -1;
        if (!a.isLaunchProduct && b.isLaunchProduct) return 1;
        return 0;
      });
    } else if (sortBy === "name-asc") {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "price-asc") {
      result.sort((a, b) => {
        const pA = parseFloat(a.price.replace(/[^\d.]/g, "")) || 0;
        const pB = parseFloat(b.price.replace(/[^\d.]/g, "")) || 0;
        return pA - pB;
      });
    } else if (sortBy === "price-desc") {
      result.sort((a, b) => {
        const pA = parseFloat(a.price.replace(/[^\d.]/g, "")) || 0;
        const pB = parseFloat(b.price.replace(/[^\d.]/g, "")) || 0;
        return pB - pA;
      });
    }

    return result;
  }, [initialProducts, selectedCategory, statusFilter, searchQuery, sortBy]);

  // Pagination calculation
  const totalItems = filteredProducts.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const validPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedItems = useMemo(() => {
    const startIndex = (validPage - 1) * pageSize;
    return filteredProducts.slice(startIndex, startIndex + pageSize);
  }, [filteredProducts, validPage, pageSize]);

  // Reset filters handler
  const handleResetFilters = () => {
    setSelectedCategory(currentCategory);
    setUserInputSearch("");
    setSortBy("featured");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  return (
    <section className="w-full py-8 sm:py-16 px-3 sm:px-6 lg:px-12 bg-canvas">
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* Controls Bar: Category Tabs, Search, and Sort */}
        <div className="space-y-5 sm:space-y-6 border-b border-border-subtle/80 pb-6">
          {/* Category Tabs */}
          {showCategoryTabs && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("all");
                  setCurrentPage(1);
                }}
                className={`px-3 sm:px-4 py-2 text-[11px] sm:text-xs tracking-[0.18em] sm:tracking-[0.2em] uppercase font-sans font-medium transition-all duration-200 ${
                  selectedCategory === "all"
                    ? "bg-brand-primary text-canvas"
                    : "bg-surface text-text-secondary hover:text-brand-primary border border-border-subtle"
                }`}
              >
                All Categories
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    setCurrentPage(1);
                  }}
                  className={`px-3 sm:px-4 py-2 text-[11px] sm:text-xs tracking-[0.18em] sm:tracking-[0.2em] uppercase font-sans font-medium transition-all duration-200 ${
                    selectedCategory === cat.slug
                      ? "bg-brand-primary text-canvas"
                      : "bg-surface text-text-secondary hover:text-brand-primary border border-border-subtle"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          {/* Search, Filter Pills & Sort Dropdown */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
            {/* Live Search Input */}
            <div className="relative w-full md:max-w-xs">
              <input
                type="text"
                placeholder="Search essentials..."
                value={searchQuery}
                onChange={(e) => {
                  setUserInputSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full bg-surface border border-border-subtle text-xs sm:text-sm text-brand-primary placeholder:text-text-muted px-3.5 py-2.5 pr-9 focus:outline-none focus:border-brand-accent transition-colors font-sans"
                aria-label="Search essentials"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setUserInputSearch("");
                    setCurrentPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-brand-primary text-xs p-1"
                  aria-label="Clear search"
                >
                  ✕
                </button>
              ) : (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </span>
              )}
            </div>

            {/* Filter Pills and Sort Select */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              {/* Availability Filter */}
              <div className="inline-flex border border-border-subtle bg-surface text-xs font-sans w-full sm:w-auto justify-between sm:justify-start">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setCurrentPage(1);
                  }}
                  className={`flex-1 sm:flex-initial px-3 py-2 uppercase tracking-wider text-[10px] sm:text-[11px] transition-colors text-center ${
                    statusFilter === "all"
                      ? "bg-brand-accent text-canvas font-medium"
                      : "text-text-secondary hover:text-brand-primary"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("available");
                    setCurrentPage(1);
                  }}
                  className={`flex-1 sm:flex-initial px-3 py-2 uppercase tracking-wider text-[10px] sm:text-[11px] transition-colors text-center border-x border-border-subtle sm:border-x-0 ${
                    statusFilter === "available"
                      ? "bg-brand-accent text-canvas font-medium"
                      : "text-text-secondary hover:text-brand-primary"
                  }`}
                >
                  Launch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("coming-soon");
                    setCurrentPage(1);
                  }}
                  className={`flex-1 sm:flex-initial px-3 py-2 uppercase tracking-wider text-[10px] sm:text-[11px] transition-colors text-center ${
                    statusFilter === "coming-soon"
                      ? "bg-brand-accent text-canvas font-medium"
                      : "text-text-secondary hover:text-brand-primary"
                  }`}
                >
                  Coming Soon
                </button>
              </div>

              {/* Sort Selector */}
              <div className="relative w-full sm:w-auto">
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as "featured" | "price-asc" | "price-desc" | "name-asc");
                    setCurrentPage(1);
                  }}
                  className="w-full sm:w-auto bg-surface border border-border-subtle text-[11px] sm:text-xs tracking-wider uppercase text-brand-primary px-3 py-2 pr-8 font-sans focus:outline-none focus:border-brand-accent cursor-pointer"
                  aria-label="Sort products"
                >
                  <option value="featured">Featured Essentials</option>
                  <option value="name-asc">Alphabetical (A-Z)</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Counter Summary */}
        <div className="flex items-center justify-between text-xs tracking-wider text-text-muted uppercase font-sans">
          <p>
            Showing <span className="font-medium text-brand-primary">{paginatedItems.length}</span> of{" "}
            <span className="font-medium text-brand-primary">{totalItems}</span> essentials
          </p>
          {totalPages > 1 && (
            <p>
              Page {validPage} of {totalPages}
            </p>
          )}
        </div>

        {/* Product Grid or Empty State */}
        {paginatedItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-8">
            {paginatedItems.map((product) => (
              <ProductCard key={product.id} product={product} layout="grid" />
            ))}
          </div>
        ) : (
          <div className="py-16 sm:py-20 text-center bg-surface border border-border-subtle/80 p-6 sm:p-8 space-y-4">
            <h3 className="font-serif text-2xl text-brand-primary">No essentials found</h3>
            <p className="text-sm text-text-secondary max-w-sm mx-auto font-sans">
              We couldn&apos;t find any items matching your selected criteria.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-block bg-brand-primary text-canvas px-6 py-3 text-xs tracking-[0.2em] uppercase font-sans font-medium hover:bg-brand-primary-hover transition-colors shadow-sm"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <nav
            aria-label="Pagination Navigation"
            className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-8 border-t border-border-subtle/80"
          >
            <button
              type="button"
              disabled={validPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-2 text-xs uppercase tracking-wider font-sans border border-border-subtle bg-surface text-brand-primary disabled:opacity-40 disabled:cursor-not-allowed hover:border-brand-accent transition-colors"
            >
              Prev
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setCurrentPage(pageNumber)}
                className={`w-8 h-8 sm:w-9 sm:h-9 text-xs font-sans font-medium transition-colors ${
                  pageNumber === validPage
                    ? "bg-brand-primary text-canvas"
                    : "bg-surface border border-border-subtle text-text-secondary hover:text-brand-primary"
                }`}
                aria-current={pageNumber === validPage ? "page" : undefined}
              >
                {pageNumber}
              </button>
            ))}

            <button
              type="button"
              disabled={validPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-2 text-xs uppercase tracking-wider font-sans border border-border-subtle bg-surface text-brand-primary disabled:opacity-40 disabled:cursor-not-allowed hover:border-brand-accent transition-colors"
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}

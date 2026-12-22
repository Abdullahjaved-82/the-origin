"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { resolveListing } from "@/lib/listing";
import { useRef, type FormEvent } from "react";
import { CATEGORIES } from "@/data/categories";
import type { CategorySlug, Product } from "@/types";
import { ProductGrid } from "./shopping/ProductGrid";

const sortOptions = [
  ["featured", "Featured"],
  ["name-asc", "Name, A to Z"],
  ["price-asc", "Price, low to high"],
  ["price-desc", "Price, high to low"],
] as const;
const availability = [
  ["", "All products"],
  ["available", "In stock"],
  ["unavailable", "Unavailable"],
] as const;

function Mark({ close = false }: { close?: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    >
      <path d={close ? "M4 4l12 12M4 16 16 4" : "M3 10h14M10 3v14"} />
    </svg>
  );
}

export function ProductListing({
  products,
  category,
}: {
  products: Product[];
  category?: CategorySlug;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const { search, status, sort, filtered, pages, page, visible } = resolveListing(products, params);
  const statusLabel = availability.find(([value]) => value === status)?.[1];
  const hasFilters = !!(search || status);
  const canFilter = products.length > 1 || hasFilters || !!category;
  function queryString(changes: Record<string, string>) {
    const next = new URLSearchParams();
    const values = { search, availability: status, sort: sort === "featured" ? "" : sort, ...changes };
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
    }
    return next.size ? "?" + next : "";
  }
  const suffix = queryString({});
  function updateQuery(changes: Record<string, string>) {
    router.push(pathname + queryString(changes), { scroll: false });
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    updateQuery({
      search: String(form.get("search") ?? "").trim(),
      availability: String(form.get("availability") ?? ""),
    });
    dialog.current?.close();
  }
  function clear() {
    updateQuery({ search: "", availability: "" });
    dialog.current?.close();
  }
  function focusResults() {
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: "start" });
  }

  return (
    <section className="catalogue" aria-label="Shop the collection">
      <nav className="collection-links" aria-label="Shopping categories">
        <Link href={"/products" + suffix} aria-current={!category ? "page" : undefined}>
          All Products
        </Link>
        {CATEGORIES.map(({ name, slug }) => (
          <Link
            key={slug}
            href={"/" + slug + suffix}
            aria-current={category === slug ? "page" : undefined}
          >
            {name}
          </Link>
        ))}
      </nav>
      <div className="shop-results" ref={results} tabIndex={-1}>
        {(canFilter || products.length > 1) && (
          <div className="shop-toolbar">
            {canFilter && (
              <button
                aria-haspopup="dialog"
                onClick={() => {
                  const panel = dialog.current!;
                  panel.querySelector("form")?.reset();
                  panel.showModal();
                }}
              >
                Filter <Mark />
              </button>
            )}
            {products.length > 1 && (
              <label className="shop-sort">
                <select
                  aria-label="Sort products"
                  value={sort === "featured" ? "" : sort}
                  onChange={(e) =>
                    updateQuery({ sort: e.target.value === "featured" ? "" : e.target.value })
                  }
                >
                  <option value="" hidden disabled>
                    Sort by
                  </option>
                  {sortOptions.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 20 20"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  fill="none"
                >
                  <path d="M10 2v15m-6-6 6 6 6-6" />
                </svg>
              </label>
            )}
          </div>
        )}
        {hasFilters && (
          <div className="shop-applied">
            {search && (
              <button aria-label="Clear search" onClick={() => updateQuery({ search: "" })}>
                “{search}” <Mark close />
              </button>
            )}
            {status && (
              <button aria-label="Clear availability" onClick={() => updateQuery({ availability: "" })}>
                {statusLabel} <Mark close />
              </button>
            )}
            <button onClick={clear}>Clear Filters</button>
          </div>
        )}
        <span role="status" className="sr-only">
          {filtered.length} products found. Page {page}.
        </span>
        {visible.length ? (
          <ProductGrid products={visible} />
        ) : (
          <div className="shop-message">
            <h3>No essentials found</h3>
            <p>
              {search
                ? "Try a different search or clear your filters."
                : "No products match this selection."}
            </p>
            <button className="shop-action" onClick={clear}>
              Clear Filters
            </button>
          </div>
        )}
        {pages > 1 && (
          <nav className="shop-pagination" aria-label="Pagination">
            {page === 1 ? <button disabled>Previous</button> : (
              <Link rel="prev" href={pathname + queryString({ page: page === 2 ? "" : String(page - 1) })}
                scroll={false} onNavigate={focusResults}>Previous</Link>
            )}
            <span>
              {page} / {pages}
            </span>
            {page === pages ? <button disabled>Next</button> : (
              <Link rel="next" href={pathname + queryString({ page: String(page + 1) })}
                scroll={false} onNavigate={focusResults}>Next</Link>
            )}
          </nav>
        )}
      </div>
      {canFilter && (
        <dialog
          ref={dialog}
          aria-labelledby="filters-heading"
          className="shop-filters"
          onClick={(e) => {
            if (e.target === e.currentTarget) dialog.current?.close();
          }}
        >
          <form key={search + "|" + status} onSubmit={apply}>
            <div>
              <h2 id="filters-heading">Filter</h2>
              <button type="button" aria-label="Close filters" onClick={() => dialog.current?.close()}>
                <Mark close />
              </button>
            </div>
            <label>
              Search this collection
              <input type="search" aria-label="Search essentials" name="search" defaultValue={search} />
            </label>
            <fieldset>
              <legend>Availability</legend>
              {availability.map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="availability"
                    value={value}
                    defaultChecked={status === value}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <button className="shop-action">Apply Filters</button>
            {hasFilters && (
              <button type="button" onClick={clear}>
                Clear Filters
              </button>
            )}
          </form>
        </dialog>
      )}
    </section>
  );
}

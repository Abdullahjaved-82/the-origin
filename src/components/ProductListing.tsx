"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
const pageSize = 12;

function updateQuery(changes: Record<string, string>) {
  const url = new URL(window.location.href);
  url.searchParams.delete("page");
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== location.href) window.history.pushState(null, "", url);
}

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
  const dialog = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const search = params.get("search")?.trim() ?? "";
  const query = search.toLowerCase();
  const [status, statusLabel] =
    availability.find(([value]) => value === params.get("availability")) ?? availability[0];
  const [sort] = sortOptions.find(([value]) => value === params.get("sort")) ?? sortOptions[0];
  const filtered = products.filter(
    (p) =>
      (!status || status === p.status) &&
      (!query ||
        [p.name, p.category, p.description].some((value) => value?.toLowerCase().includes(query))),
  );
  filtered.sort((a, b) => {
    switch (sort) {
      case "name-asc":
        return a.name.localeCompare(b.name);
      case "price-asc":
        return a.unitPrice - b.unitPrice;
      case "price-desc":
        return b.unitPrice - a.unitPrice;
      default:
        return Number(!!b.isLaunchProduct) - Number(!!a.isLaunchProduct);
    }
  });
  const pages = Math.ceil(filtered.length / pageSize);
  const page = Math.max(1, Math.min(pages, Math.trunc(Number(params.get("page"))) || 1));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const hasFilters = !!(search || status);
  const canFilter = products.length > 1 || hasFilters || !!category;
  const categoryQuery = new URLSearchParams(params);
  categoryQuery.delete("page");
  const suffix = categoryQuery.size ? "?" + categoryQuery : "";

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
  function goTo(n: number) {
    updateQuery({ page: n === 1 ? "" : String(n) });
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
            <button onClick={() => goTo(page - 1)} disabled={page === 1}>
              Previous
            </button>
            <span>
              {page} / {pages}
            </span>
            <button onClick={() => goTo(page + 1)} disabled={page === pages}>
              Next
            </button>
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

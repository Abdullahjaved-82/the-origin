import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeading, AdminPageFrame, StatusPill } from "../AdminShell";
import { fetchAdminProducts, fetchCategories } from "../api";
import { ProductRowActions } from "./ProductRowActions";

export const metadata: Metadata = {
  title: "Products | The Origin",
  robots: { index: false, follow: false },
};

const CATEGORY_FILTERS = ["all", "skincare", "haircare", "makeup", "accessories"] as const;
const STATUS_FILTERS = ["all", "draft", "published", "archived"] as const;

function money(value: number | null): string {
  if (value === null) return "—";
  return `Rs. ${value.toLocaleString("en-PK")}`;
}

function stockLabel(stock: number | null): string {
  // An uncounted product has no quantity; showing 0 would be an invented value.
  if (stock === null) return "Uncounted";
  return String(stock);
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const category = first(params.category);
  const publicationStatus = first(params.publicationStatus);
  const search = first(params.search);

  const [productsResult, categoriesResult] = await Promise.all([
    fetchAdminProducts({
      category: category && category !== "all" ? category : undefined,
      publicationStatus:
        publicationStatus && publicationStatus !== "all" ? publicationStatus : undefined,
      search: search || undefined,
      limit: 100,
    }),
    fetchCategories(),
  ]);

  const categories = categoriesResult.ok ? categoriesResult.data : [];

  return (
    <AdminPageFrame current="products">
      <div className="mx-auto max-w-6xl">
        <AdminHeading
          kicker="Administration"
          title="Products"
          description="Create and edit the catalogue, control what the storefront shows, and move products between draft, published and archived."
          action={
            <Link
              href="/admin/products/new"
              className="flex min-h-12 items-center justify-center bg-brand-primary px-7 text-xs font-medium tracking-[0.2em] text-canvas uppercase transition-colors hover:bg-brand-primary-hover"
            >
              New product
            </Link>
          }
        />

        {/* Filters are plain links so the page works without client JavaScript. */}
        <div className="mt-7 space-y-3">
          <FilterRow
            label="Category"
            options={CATEGORY_FILTERS}
            current={category ?? "all"}
            params={{ publicationStatus, search }}
            name="category"
          />
          <FilterRow
            label="Status"
            options={STATUS_FILTERS}
            current={publicationStatus ?? "all"}
            params={{ category, search }}
            name="publicationStatus"
          />
        </div>

        {!productsResult.ok ? (
          <p role="alert" className="mt-8 border border-border-subtle bg-canvas-subtle px-5 py-4 text-sm">
            {productsResult.status === 401 || productsResult.status === 403
              ? "Your session has expired. Please sign in again."
              : productsResult.message}
          </p>
        ) : productsResult.data.products.length === 0 ? (
          <p className="mt-8 border border-border-subtle bg-canvas-subtle px-5 py-4 text-sm text-text-secondary">
            No products match these filters.
          </p>
        ) : (
          <>
            <p className="mt-8 text-xs tracking-[0.14em] text-text-secondary uppercase">
              {productsResult.data.total} {productsResult.data.total === 1 ? "product" : "products"}
            </p>

            {/* Table on wide screens; stacked cards on phones. */}
            <div className="mt-3 hidden overflow-x-auto border border-border-subtle md:block">
              <table className="w-full min-w-3xl border-collapse text-left text-sm">
                <thead className="bg-canvas-subtle text-[10px] tracking-[0.16em] text-text-secondary uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Product</th>
                    <th scope="col" className="px-4 py-3 font-medium">Category</th>
                    <th scope="col" className="px-4 py-3 font-medium">Price</th>
                    <th scope="col" className="px-4 py-3 font-medium">Stock</th>
                    <th scope="col" className="px-4 py-3 font-medium">Status</th>
                    <th scope="col" className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {productsResult.data.products.map((product) => (
                    <tr key={product.id} className="border-t border-border-subtle align-top">
                      <td className="px-4 py-4">
                        <Link href={`/admin/products/${product.id}`} className="font-medium hover:underline">
                          {product.name}
                        </Link>
                        <span className="mt-1 block text-xs wrap-anywhere text-text-muted">/{product.slug}</span>
                        {product.sku && <span className="mt-0.5 block text-xs text-text-muted">{product.sku}</span>}
                      </td>
                      <td className="px-4 py-4 capitalize">{product.category}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {product.discountPrice !== null ? (
                          <>
                            <span className="block">{money(product.discountPrice)}</span>
                            <span className="block text-xs text-text-muted line-through">{money(product.price)}</span>
                          </>
                        ) : (
                          money(product.price)
                        )}
                      </td>
                      <td className={`px-4 py-4 whitespace-nowrap ${product.stock === null ? "text-text-muted" : ""}`}>
                        {stockLabel(product.stock)}
                      </td>
                      <td className="px-4 py-4"><StatusPill status={product.publicationStatus} /></td>
                      <td className="px-4 py-4">
                        <ProductRowActions id={product.id} status={product.publicationStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="mt-3 space-y-3 md:hidden">
              {productsResult.data.products.map((product) => (
                <li key={product.id} className="border border-border-subtle bg-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/admin/products/${product.id}`} className="font-medium hover:underline">
                        {product.name}
                      </Link>
                      <span className="mt-1 block text-xs wrap-anywhere text-text-muted">/{product.slug}</span>
                    </div>
                    <StatusPill status={product.publicationStatus} />
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-3 text-xs">
                    <div><dt className="text-text-muted">Category</dt><dd className="mt-0.5 capitalize">{product.category}</dd></div>
                    <div><dt className="text-text-muted">Price</dt><dd className="mt-0.5">{money(product.discountPrice ?? product.price)}</dd></div>
                    <div><dt className="text-text-muted">Stock</dt><dd className="mt-0.5">{stockLabel(product.stock)}</dd></div>
                  </dl>
                  <div className="mt-4"><ProductRowActions id={product.id} status={product.publicationStatus} /></div>
                </li>
              ))}
            </ul>
          </>
        )}

        {categories.length > 0 && (
          <p className="mt-8 text-xs text-text-muted">
            Categories: {categories.map((entry) => entry.name).join(" · ")}
          </p>
        )}
      </div>
    </AdminPageFrame>
  );
}

function FilterRow({
  label: rowLabel,
  options,
  current,
  params,
  name,
}: {
  label: string;
  options: readonly string[];
  current: string;
  params: Record<string, string | undefined>;
  name: string;
}) {
  const build = (value: string) => {
    const search = new URLSearchParams();
    for (const [key, entry] of Object.entries(params)) {
      if (entry) search.set(key, entry);
    }
    if (value !== "all") search.set(name, value);
    else search.delete(name);
    const query = search.toString();
    return query ? `/admin/products?${query}` : "/admin/products";
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 text-[10px] tracking-[0.16em] text-text-muted uppercase">{rowLabel}</span>
      {options.map((option) => (
        <Link
          key={option}
          href={build(option)}
          aria-current={current === option ? "true" : undefined}
          className={`border px-3 py-1.5 text-[10px] font-medium tracking-[0.14em] uppercase transition-colors ${
            current === option
              ? "border-brand-primary bg-brand-primary text-canvas"
              : "border-border text-text-secondary hover:border-brand-accent hover:text-brand-primary"
          }`}
        >
          {option}
        </Link>
      ))}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeading, AdminPageFrame, StatusPill } from "../AdminShell";
import { fetchInventory } from "../api";

export const metadata: Metadata = {
  title: "Inventory | The Origin",
  robots: { index: false, follow: false },
};

function stockLabel(stock: number | null): string {
  // Never render an uncounted product as zero: the quantity is unknown.
  return stock === null ? "Uncounted" : String(stock);
}

export default async function InventoryPage() {
  const inventory = await fetchInventory();

  return (
    <AdminPageFrame current="inventory">
      <div className="mx-auto max-w-6xl">
        <AdminHeading
          kicker="Administration"
          title="Inventory"
          description="Record opening counts and adjust stock. Every change is written to an append-only history with the administrator who made it."
        />

        {!inventory.ok ? (
          <p role="alert" className="mt-8 border border-border-subtle bg-canvas-subtle px-5 py-4 text-sm">
            {inventory.status === 401 || inventory.status === 403
              ? "Your session has expired. Please sign in again."
              : inventory.message}
          </p>
        ) : (
          <>
            <dl className="mt-8 grid gap-4 sm:grid-cols-3">
              <div className="border border-border-subtle bg-canvas-subtle px-5 py-4">
                <dt className="text-[10px] tracking-[0.16em] text-text-secondary uppercase">Products</dt>
                <dd className="mt-2 font-serif text-3xl">{inventory.data.total}</dd>
              </div>
              <div className="border border-border-subtle bg-canvas-subtle px-5 py-4">
                <dt className="text-[10px] tracking-[0.16em] text-text-secondary uppercase">Awaiting opening count</dt>
                <dd className="mt-2 font-serif text-3xl">{inventory.data.uncounted}</dd>
              </div>
              <div className="border border-border-subtle bg-canvas-subtle px-5 py-4">
                <dt className="text-[10px] tracking-[0.16em] text-text-secondary uppercase">Counted</dt>
                <dd className="mt-2 font-serif text-3xl">{inventory.data.total - inventory.data.uncounted}</dd>
              </div>
            </dl>

            {inventory.data.products.length === 0 ? (
              <p className="mt-6 border border-border-subtle bg-canvas-subtle px-5 py-4 text-sm text-text-secondary">
                No products yet. Create one from the products page to begin tracking stock.
              </p>
            ) : (
              <>
                <div className="mt-8 hidden overflow-x-auto border border-border-subtle md:block">
                  <table className="w-full min-w-3xl border-collapse text-left text-sm">
                    <thead className="bg-canvas-subtle text-[10px] tracking-[0.16em] text-text-secondary uppercase">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-medium">Product</th>
                        <th scope="col" className="px-4 py-3 font-medium">SKU</th>
                        <th scope="col" className="px-4 py-3 font-medium">Stock</th>
                        <th scope="col" className="px-4 py-3 font-medium">Status</th>
                        <th scope="col" className="px-4 py-3 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventory.data.products.map((product) => (
                        <tr key={product.id} className="border-t border-border-subtle align-top">
                          <td className="px-4 py-4">
                            <Link href={`/admin/inventory/${product.id}`} className="font-medium hover:underline">
                              {product.name}
                            </Link>
                            <span className="mt-1 block text-xs wrap-anywhere text-text-muted">/{product.slug}</span>
                          </td>
                          <td className="px-4 py-4 text-text-secondary">{product.sku ?? "—"}</td>
                          <td className="px-4 py-4">
                            <span className={product.stock === null ? "text-text-muted italic" : "font-medium"}>
                              {stockLabel(product.stock)}
                            </span>
                          </td>
                          <td className="px-4 py-4"><StatusPill status={product.publicationStatus} /></td>
                          <td className="px-4 py-4">
                            <Link
                              href={`/admin/inventory/${product.id}`}
                              className="border border-brand-accent bg-brand-accent/10 px-3 py-1.5 text-[10px] font-medium tracking-[0.14em] text-brand-primary uppercase transition-colors hover:bg-brand-accent/20"
                            >
                              {product.stock === null ? "Record count" : "Adjust"}
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className="mt-6 space-y-3 md:hidden">
                  {inventory.data.products.map((product) => (
                    <li key={product.id} className="border border-border-subtle bg-surface p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link href={`/admin/inventory/${product.id}`} className="font-medium hover:underline">
                            {product.name}
                          </Link>
                          <span className="mt-1 block text-xs wrap-anywhere text-text-muted">/{product.slug}</span>
                        </div>
                        <StatusPill status={product.publicationStatus} />
                      </div>
                      <p className="mt-3 text-sm">
                        Stock:{" "}
                        <strong className={product.stock === null ? "font-normal text-text-muted italic" : "font-medium"}>
                          {stockLabel(product.stock)}
                        </strong>
                      </p>
                      <Link
                        href={`/admin/inventory/${product.id}`}
                        className="mt-3 inline-block border border-brand-accent bg-brand-accent/10 px-3 py-1.5 text-[10px] font-medium tracking-[0.14em] text-brand-primary uppercase"
                      >
                        {product.stock === null ? "Record count" : "Adjust stock"}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </AdminPageFrame>
  );
}

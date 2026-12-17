import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeading, AdminPageFrame, StatusPill } from "../../AdminShell";
import { fetchAdminProduct, fetchMovements, type InventoryMovement } from "../../api";
import { StockForm } from "../StockForm";

export const metadata: Metadata = {
  title: "Stock | The Origin",
  robots: { index: false, follow: false },
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-PK", {
    year: "numeric", month: "short", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  });
}

function delta(movement: InventoryMovement): string {
  if (movement.kind === "opening") return `+${movement.delta}`;
  return movement.delta > 0 ? `+${movement.delta}` : String(movement.delta);
}

export default async function StockPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await fetchAdminProduct(id);
  if (!product.ok && product.status === 404) notFound();

  const movements = product.ok ? await fetchMovements(id) : null;

  return (
    <AdminPageFrame current="inventory">
      <div className="mx-auto max-w-6xl">
        <AdminHeading
          kicker="Inventory"
          title={product.ok ? product.data.name : "Stock"}
          description={product.ok ? `/${product.data.slug}` : undefined}
          action={
            product.ok ? (
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill status={product.data.publicationStatus} />
                <Link
                  href={`/admin/products/${product.data.id}`}
                  className="border border-border px-4 py-2.5 text-[10px] font-medium tracking-[0.14em] text-text-secondary uppercase transition-colors hover:border-brand-accent hover:text-brand-primary"
                >
                  Edit product
                </Link>
              </div>
            ) : undefined
          }
        />

        {!product.ok ? (
          <p role="alert" className="mt-8 border border-border-subtle bg-canvas-subtle px-5 py-4 text-sm">
            {product.status === 401 || product.status === 403
              ? "Your session has expired. Please sign in again."
              : product.message}
          </p>
        ) : (
          <>
            <section className="mt-8 border border-border-subtle bg-canvas-subtle px-6 py-6">
              <p className="text-[10px] tracking-[0.16em] text-text-secondary uppercase">Current stock</p>
              <p className="mt-2 font-serif text-5xl">
                {product.data.stock === null ? (
                  <span className="text-2xl text-text-muted italic">Uncounted</span>
                ) : (
                  product.data.stock
                )}
              </p>
              <p className="mt-3 max-w-xl text-sm text-text-secondary">
                {product.data.stock === null
                  ? "Record the physical count to begin selling this product. No quantity is assumed."
                  : "Each change below is permanent. Use a new entry with its own reason to correct a mistake."}
              </p>
            </section>

            <StockForm id={product.data.id} slug={product.data.slug} stock={product.data.stock} />

            <section className="mt-12 max-w-4xl">
              <h2 className="font-serif text-2xl">History</h2>
              <p className="mt-2 text-sm text-text-secondary">
                Append-only. Entries cannot be edited or deleted.
              </p>

              {!movements ? null : !movements.ok ? (
                <p role="alert" className="mt-5 border border-border-subtle bg-canvas-subtle px-5 py-4 text-sm">
                  {movements.message}
                </p>
              ) : movements.data.length === 0 ? (
                <p className="mt-5 border border-border-subtle bg-canvas-subtle px-5 py-4 text-sm text-text-secondary">
                  No stock movements recorded yet.
                </p>
              ) : (
                <>
                  <div className="mt-5 hidden overflow-x-auto border border-border-subtle sm:block">
                    <table className="w-full min-w-2xl border-collapse text-left text-sm">
                      <thead className="bg-canvas-subtle text-[10px] tracking-[0.16em] text-text-secondary uppercase">
                        <tr>
                          <th scope="col" className="px-4 py-3 font-medium">When</th>
                          <th scope="col" className="px-4 py-3 font-medium">Type</th>
                          <th scope="col" className="px-4 py-3 font-medium">Change</th>
                          <th scope="col" className="px-4 py-3 font-medium">Result</th>
                          <th scope="col" className="px-4 py-3 font-medium">Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {movements.data.map((movement) => (
                          <tr key={movement.id} className="border-t border-border-subtle align-top">
                            <td className="px-4 py-3 whitespace-nowrap text-text-secondary">{formatDate(movement.createdAt)}</td>
                            <td className="px-4 py-3 capitalize">{movement.kind}</td>
                            <td className="px-4 py-3 font-medium whitespace-nowrap">{delta(movement)}</td>
                            <td className="px-4 py-3">{movement.stockAfter}</td>
                            <td className="px-4 py-3 wrap-anywhere">
                              {movement.reason}
                              {movement.actorId && (
                                <span className="mt-1 block text-xs text-text-muted">by administrator</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <ol className="mt-5 space-y-3 sm:hidden">
                    {movements.data.map((movement) => (
                      <li key={movement.id} className="border border-border-subtle bg-surface p-4 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-medium capitalize">{movement.kind}</span>
                          <span className="font-medium">{delta(movement)}</span>
                        </div>
                        <p className="mt-2 text-xs text-text-secondary">{formatDate(movement.createdAt)}</p>
                        <p className="mt-2 wrap-anywhere">{movement.reason}</p>
                        <p className="mt-1 text-xs text-text-muted">Result: {movement.stockAfter} in stock</p>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </AdminPageFrame>
  );
}

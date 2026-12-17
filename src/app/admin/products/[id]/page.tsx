import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeading, AdminPageFrame, StatusPill } from "../../AdminShell";
import { fetchAdminProduct, fetchCategories } from "../../api";
import { EditProductForm } from "../ProductForm";

export const metadata: Metadata = {
  title: "Edit product | The Origin",
  robots: { index: false, follow: false },
};

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [product, categories] = await Promise.all([
    fetchAdminProduct(id),
    fetchCategories(),
  ]);

  // A missing product is a real 404; an authorization or service failure is not.
  if (!product.ok && product.status === 404) notFound();

  return (
    <AdminPageFrame current="products">
      <div className="mx-auto max-w-6xl">
        <AdminHeading
          kicker="Products"
          title={product.ok ? product.data.name : "Edit product"}
          description={product.ok ? `/${product.data.slug}` : undefined}
          action={
            product.ok ? (
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill status={product.data.publicationStatus} />
                <Link
                  href={`/admin/inventory/${product.data.id}`}
                  className="border border-border px-4 py-2.5 text-[10px] font-medium tracking-[0.14em] text-text-secondary uppercase transition-colors hover:border-brand-accent hover:text-brand-primary"
                >
                  Stock & history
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
        ) : !categories.ok ? (
          <p role="alert" className="mt-8 border border-border-subtle bg-canvas-subtle px-5 py-4 text-sm">
            {categories.message}
          </p>
        ) : (
          <>
            <EditProductForm product={product.data} categories={categories.data} />
            <section className="mt-12 max-w-4xl border-t border-border-subtle pt-8">
              <h2 className="font-serif text-2xl">Stock</h2>
              <p className="mt-2 text-sm text-text-secondary">
                Stock is managed on the inventory page so every change is recorded. Current level:{" "}
                <strong className="font-medium text-brand-primary">
                  {product.data.stock === null ? "uncounted" : product.data.stock}
                </strong>
                .
              </p>
              <Link
                href={`/admin/inventory/${product.data.id}`}
                className="mt-4 inline-block text-sm underline underline-offset-4 hover:text-brand-primary"
              >
                Manage stock and view history
              </Link>
            </section>
          </>
        )}
      </div>
    </AdminPageFrame>
  );
}

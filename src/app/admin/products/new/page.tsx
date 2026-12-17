import type { Metadata } from "next";
import { AdminHeading, AdminPageFrame } from "../../AdminShell";
import { fetchCategories } from "../../api";
import { CreateProductForm } from "../ProductForm";

export const metadata: Metadata = {
  title: "New product | The Origin",
  robots: { index: false, follow: false },
};

export default async function NewProductPage() {
  const categories = await fetchCategories();

  return (
    <AdminPageFrame current="products">
      <div className="mx-auto max-w-6xl">
        <AdminHeading
          kicker="Products"
          title="New product"
          description="Add a catalogue entry. It is created as a draft with no stock; publish it and record an opening count when it is ready to sell."
        />
        {!categories.ok ? (
          <p role="alert" className="mt-8 border border-border-subtle bg-canvas-subtle px-5 py-4 text-sm">
            {categories.message}
          </p>
        ) : (
          <CreateProductForm categories={categories.data} />
        )}
      </div>
    </AdminPageFrame>
  );
}

"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { createProduct, editProduct, type ActionState } from "./actions";
import type { AdminProduct, CategoryOption } from "../api";

const field =
  "mt-2 w-full border border-border bg-surface px-3 py-2.5 text-sm placeholder:text-text-muted focus:border-brand-accent focus:outline-2 focus:outline-brand-accent/25";
const label = "text-xs font-medium tracking-[0.12em] text-text-secondary uppercase";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 200);
}

function Field({
  id,
  title,
  error,
  hint,
  children,
}: {
  id: string;
  title: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={label}>{title}</label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-text-muted">{hint}</p>}
      {error && <p className="mt-1.5 text-xs text-red-800" role="alert">{error}</p>}
    </div>
  );
}

/** Shared field set for create and edit. `product` present means edit mode. */
function ProductFields({
  product,
  categories,
  fields,
}: {
  product?: AdminProduct;
  categories: CategoryOption[];
  fields?: Record<string, string>;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(product));
  const suggested = useMemo(() => slugify(name), [name]);

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <Field id="name" title="Name" error={fields?.name}>
        <input
          id="name"
          name="name"
          required
          maxLength={160}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (!slugEdited) setSlug(slugify(event.target.value));
          }}
          className={field}
        />
      </Field>

      <Field
        id="slug"
        title="Slug"
        error={fields?.slug}
        hint={!slugEdited && suggested ? `Suggested: ${suggested}` : "Used in the storefront URL"}
      >
        <input
          id="slug"
          name="slug"
          required
          maxLength={200}
          pattern="[a-z0-9-]+"
          value={slug}
          onChange={(event) => {
            setSlugEdited(true);
            setSlug(event.target.value);
          }}
          className={field}
        />
      </Field>

      <Field id="category" title="Category" error={fields?.category}>
        <select id="category" name="category" required defaultValue={product?.category ?? ""} className={field}>
          <option value="" disabled>Choose a category</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>{category.name}</option>
          ))}
        </select>
      </Field>

      <Field id="sku" title="SKU" error={fields?.sku} hint="Optional. Must be unique.">
        <input id="sku" name="sku" maxLength={100} defaultValue={product?.sku ?? ""} className={field} />
      </Field>

      <Field id="price" title="Price (PKR)" error={fields?.price}>
        <input
          id="price"
          name="price"
          type="number"
          required
          min="0"
          step="0.01"
          defaultValue={product ? product.price : ""}
          className={field}
        />
      </Field>

      <Field
        id="discountPrice"
        title="Discount price (PKR)"
        error={fields?.discountPrice}
        hint="Optional. Must be below the price."
      >
        <input
          id="discountPrice"
          name="discountPrice"
          type="number"
          min="0"
          step="0.01"
          defaultValue={product?.discountPrice ?? ""}
          className={field}
        />
      </Field>

      <div className="sm:col-span-2">
        <Field id="imageUrl" title="Cloudinary image URL" error={fields?.imageUrl} hint="Optional. Leave blank to use the local launch image when available.">
          <input
            id="imageUrl"
            name="imageUrl"
            type="url"
            maxLength={2048}
            placeholder="https://res.cloudinary.com/my-cloud/image/upload/product.webp"
            pattern={String.raw`https://res\.cloudinary\.com/[\w\-]+/image/upload/[^\s?#\\]+`}
            title="Use a public Cloudinary image delivery URL."
            defaultValue={product?.imageUrl ?? ""}
            className={field}
          />
        </Field>
      </div>

      <div className="sm:col-span-2">
        <Field id="description" title="Description" error={fields?.description}>
          <textarea id="description" name="description" rows={3} maxLength={5000}
            defaultValue={product?.description ?? ""} className={field} />
        </Field>
      </div>

      <div className="sm:col-span-2">
        <Field id="benefits" title="Benefits" error={fields?.benefits} hint="One per line.">
          <textarea id="benefits" name="benefits" rows={4} maxLength={2400}
            defaultValue={(product?.benefits ?? []).join("\n")} className={field} />
        </Field>
      </div>

      <Field id="ingredients" title="Ingredients" error={fields?.ingredients}>
        <textarea id="ingredients" name="ingredients" rows={3} maxLength={5000}
          defaultValue={product?.ingredients ?? ""} className={field} />
      </Field>

      <Field id="usageInstructions" title="Usage instructions" error={fields?.usageInstructions}>
        <textarea id="usageInstructions" name="usageInstructions" rows={3} maxLength={5000}
          defaultValue={product?.usageInstructions ?? ""} className={field} />
      </Field>

      <label className="flex items-start gap-3 text-sm sm:col-span-2">
        <input type="checkbox" name="isAvailable" defaultChecked={product?.isAvailable ?? false}
          className="mt-0.5 size-4 accent-[var(--brand-accent)]" />
        <span>
          Available for sale
          <span className="mt-1 block text-xs text-text-muted">
            Published products with this option appear even when sold out. Purchasing requires a positive stock count.
          </span>
        </span>
      </label>
    </div>
  );
}

const submitButton =
  "flex min-h-12 items-center justify-center gap-3 bg-brand-primary px-8 text-xs font-medium tracking-[0.2em] text-canvas uppercase transition-colors hover:bg-brand-primary-hover disabled:cursor-wait disabled:opacity-70";
const cancelLink =
  "flex min-h-12 items-center justify-center border border-border px-8 text-xs font-medium tracking-[0.2em] text-text-secondary uppercase transition-colors hover:text-brand-primary";

export function CreateProductForm({ categories }: { categories: CategoryOption[] }) {
  const [state, submit, pending] = useActionState<ActionState | null, FormData>(createProduct, null);

  return (
    <form action={submit} className="mt-8 max-w-4xl space-y-8" aria-busy={pending}>
      <ProductFields categories={categories} fields={state?.fields} />
      {state?.message && <p role="alert" className="text-sm text-red-800">{state.message}</p>}
      <div className="flex flex-wrap gap-3 border-t border-border-subtle pt-6">
        <button type="submit" disabled={pending} className={submitButton}>
          {pending ? "Creating…" : "Create product"}
        </button>
        <Link href="/admin/products" className={cancelLink}>Cancel</Link>
      </div>
      <p className="max-w-xl text-xs text-text-secondary">
        New products start as drafts and have no stock. Set the publication status and record an
        opening count before the product can be sold.
      </p>
    </form>
  );
}

export function EditProductForm({
  product,
  categories,
}: {
  product: AdminProduct;
  categories: CategoryOption[];
}) {
  const [state, submit, pending] = useActionState<ActionState | null, FormData>(editProduct, null);

  return (
    <form action={submit} className="mt-8 max-w-4xl space-y-8" aria-busy={pending}>
      <input type="hidden" name="id" value={product.id} />
      <ProductFields product={product} categories={categories} fields={state?.fields} />

      <Field id="publicationStatus" title="Publication status" error={state?.fields?.publicationStatus}>
        <select id="publicationStatus" name="publicationStatus"
          defaultValue={product.publicationStatus} className={`${field} sm:max-w-xs`}>
          <option value="draft">Draft — hidden from the storefront</option>
          <option value="published">Published — visible when available</option>
          <option value="archived">Archived — kept, not sold</option>
        </select>
      </Field>

      <output aria-live="polite" className="block text-sm text-brand-accent">
        {state?.message}
      </output>
      {state?.message && state.message !== "Saved." && (
        <p role="alert" className="-mt-4 text-sm text-red-800">{state.message}</p>
      )}

      <div className="flex flex-wrap gap-3 border-t border-border-subtle pt-6">
        <button type="submit" disabled={pending} className={submitButton}>
          {pending ? "Saving…" : "Save changes"}
        </button>
        <Link href="/admin/products" className={cancelLink}>Back to products</Link>
      </div>
    </form>
  );
}

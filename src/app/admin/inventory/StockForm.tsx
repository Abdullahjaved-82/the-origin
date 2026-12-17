"use client";

import { useActionState } from "react";
import { adjustStock, type ActionState } from "../products/actions";

const field =
  "mt-2 w-full border border-border bg-surface px-3 py-2.5 text-sm placeholder:text-text-muted focus:border-brand-accent focus:outline-2 focus:outline-brand-accent/25";
const label = "text-xs font-medium tracking-[0.12em] text-text-secondary uppercase";

/**
 * Stock adjustment form.
 *
 * When the product has never been counted, only an opening count is offered:
 * there is no known level to adjust from, and inventing one would be wrong.
 */
export function StockForm({
  id,
  slug,
  stock,
}: {
  id: string;
  slug: string;
  stock: number | null;
}) {
  const uncounted = stock === null;
  const [state, submit, pending] = useActionState<ActionState | null, FormData>(adjustStock, null);

  return (
    <form action={submit} className="mt-6 max-w-2xl space-y-5" aria-busy={pending}>
      <input type="hidden" name="id" value={id} />
      {uncounted && <input type="hidden" name="opening" value="true" />}

      <div>
        <label htmlFor="delta" className={label}>
          {uncounted ? "Counted quantity" : "Adjustment (+ or −)"}
        </label>
        <input
          id="delta"
          name="delta"
          type="number"
          step="1"
          min={uncounted ? "0" : undefined}
          required
          inputMode="numeric"
          placeholder={uncounted ? "e.g. 24" : "e.g. 6 or -2"}
          className={field}
        />
        {state?.fields?.delta ? (
          <p className="mt-1.5 text-xs text-red-800" role="alert">{state.fields.delta}</p>
        ) : (
          <p className="mt-1.5 text-xs text-text-muted">
            {uncounted
              ? `Enter the physical count for /${slug}. This can only be recorded once.`
              : "Positive adds stock, negative removes it. Use a separate entry for each reason."}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="reason" className={label}>Reason</label>
        <input
          id="reason"
          name="reason"
          required
          maxLength={500}
          placeholder={uncounted ? "Opening physical count" : "Restock, correction, damage…"}
          className={field}
        />
        {state?.fields?.reason && (
          <p className="mt-1.5 text-xs text-red-800" role="alert">{state.fields.reason}</p>
        )}
      </div>

      <output aria-live="polite" className="block text-sm text-brand-accent">{state?.message}</output>
      {state?.message && !/^(Opening count recorded|Stock updated)/.test(state.message) && (
        <p role="alert" className="-mt-2 text-sm text-red-800">{state.message}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex min-h-12 items-center justify-center bg-brand-primary px-8 text-xs font-medium tracking-[0.2em] text-canvas uppercase transition-colors hover:bg-brand-primary-hover disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Recording…" : uncounted ? "Record opening count" : "Record adjustment"}
      </button>

      {uncounted && (
        <p className="text-xs text-text-secondary">
          Until an opening count is recorded the product cannot be purchased, but it stays visible
          if it is published and marked available.
        </p>
      )}
    </form>
  );
}

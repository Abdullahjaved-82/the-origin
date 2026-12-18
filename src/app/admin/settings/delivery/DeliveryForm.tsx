"use client";

import { useActionState, useState } from "react";
import { buttonClass, fieldClass, type DeliverySettings } from "@/lib/orders";
import { saveDelivery } from "../../orders/actions";

export function DeliveryForm({ settings }: { settings: DeliverySettings | null }) {
  const [result, action, pending] = useActionState(saveDelivery, null);
  const [free, setFree] = useState(settings?.freeShipping ?? false);
  const [cod, setCod] = useState(settings?.cod ?? false);
  const [standard, setStandard] = useState(settings?.standard ?? "");
  const [minimum, setMinimum] = useState(settings?.minimum ?? "");
  const check = "size-5 shrink-0 accent-brand-primary";
  return (
    <form action={action} className="mt-8 space-y-6 text-sm">
      {!settings && (
        <p className="border-l-4 border-brand-accent bg-canvas-subtle p-5">
          Checkout is closed until you save a delivery charge and enable Cash on Delivery.
        </p>
      )}
      <fieldset disabled={pending} className="space-y-6 border border-border bg-surface-tint p-5 sm:p-8">
        <label className="block">
          Standard delivery charge (PKR)
          <input
            className={fieldClass}
            required
            inputMode="decimal"
            name="standard"
            value={standard}
            onChange={(e) => setStandard(e.target.value)}
            aria-invalid={!!result?.fields?.standard}
          />
          <span className="text-red-800">{result?.fields?.standard}</span>
        </label>
        <label className="flex min-h-11 items-center gap-3 border-t border-border pt-5">
          <input
            type="checkbox"
            name="freeShipping"
            checked={free}
            onChange={(e) => setFree(e.target.checked)}
            className={check}
          />
          Enable free shipping
        </label>
        <label className="block">
          Minimum subtotal for free shipping (PKR)
          <input
            name="minimum"
            className={fieldClass}
            inputMode="decimal"
            value={minimum}
            required={free}
            onChange={(e) => setMinimum(e.target.value)}
            aria-invalid={!!result?.fields?.minimum}
          />
          <span className="text-red-800">{result?.fields?.minimum}</span>
          <span className="mt-2 block text-text-secondary">
            When enabled, free shipping applies at or above this amount after product discounts.
          </span>
        </label>
        <label className="flex min-h-11 items-center gap-3 border-t border-border pt-5">
          <input
            type="checkbox"
            name="cod"
            checked={cod}
            onChange={(e) => setCod(e.target.checked)}
            className={check}
          />
          Enable Cash on Delivery
        </label>
        {!cod && <p>New orders will be paused. Existing orders can still be managed.</p>}
      </fieldset>
      <button className={buttonClass} disabled={pending}>
        {pending ? "Saving…" : "Save delivery settings"}
      </button>
      {result && <p role={result.success ? "status" : "alert"}>{result.message}</p>}
    </form>
  );
}

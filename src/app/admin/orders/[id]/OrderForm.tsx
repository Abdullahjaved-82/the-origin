"use client";

import { useActionState, useState } from "react";
import { buttonClass, fieldClass, type AdminOrder } from "@/lib/orders";
import { updateOrder } from "../actions";

const choices = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: ["refunded"],
};
const confirmText: Record<string, string> = {
  cancelled: "Cancel this order and restore all quantities to inventory.",
  returned: "I have received all returned items and confirm they can be restocked.",
  delivered: "I confirm the order was delivered and the full cash payment collected.",
  refunded: "I confirm the collected payment has been refunded.",
};

export function OrderForm({
  id,
  status,
  paymentStatus,
}: Pick<AdminOrder, "id" | "status" | "paymentStatus">) {
  const [result, action, pending] = useActionState(updateOrder, null);
  const [next, setNext] = useState("");
  if (!choices[status].length || (status === "returned" && paymentStatus !== "collected")) return null;
  return (
    <form action={action} className="space-y-4 border-y border-border py-6 text-sm">
      <input type="hidden" name="id" value={id} />
      <label className="block">
        Update order
        <select
          className={fieldClass}
          name="status"
          value={next}
          required
          onChange={(e) => setNext(e.target.value)}
        >
          <option value="" disabled>
            Choose an action
          </option>
          {choices[status].map((s) => (
            <option key={s} value={s}>
              {s === "refunded" ? "Record refund" : "Mark as " + s}
            </option>
          ))}
        </select>
      </label>
      {confirmText[next] && (
        <label key={next} className="flex items-start gap-3 leading-6">
          <input
            type="checkbox"
            required
            name="received"
            className="mt-0.5 size-5 shrink-0 accent-brand-primary"
          />
          {confirmText[next]}
        </label>
      )}
      <button disabled={pending} className={buttonClass}>
        {pending ? "Updating…" : "Update order"}
      </button>
      {result && <p role={result.success ? "status" : "alert"}>{result.message}</p>}
    </form>
  );
}

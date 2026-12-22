"use client";
import { useRemovedNotice } from "@/context/CartContext";

export function BagNotice() {
  const { visible, dismiss } = useRemovedNotice();
  return visible ? (
    <div className="bag-notice" role="status">
      Unavailable items were removed from your bag. Please review what’s left.
      <button className="text-action" onClick={dismiss}>
        Dismiss
      </button>
    </div>
  ) : null;
}

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";
import { purchaseMessage } from "../ProductOffer";
import type { Product } from "@/types";

export function usePurchase(product: Product) {
  const { addItem, items, isLoaded, totalCount } = useCart();
  const inBag = items.find((item) => item.productId === product.id)?.quantity ?? 0;
  const remaining = Math.max(0, product.maxQuantity - inBag);
  const message = purchaseMessage(product, remaining);
  const router = useRouter();
  const [checkingOut, startCheckout] = useTransition();
  const [result, setFeedback] = useState<"added" | "error" | null>(null);
  const feedback = checkingOut ? "checkout" : result;
  const lock = useRef(false);
  useEffect(() => {
    if (result !== "added") return;
    const timer = setTimeout(() => {
      lock.current = false;
      setFeedback(null);
    }, 1200);
    return () => clearTimeout(timer);
  }, [result]);

  function purchase(quantity = 1, checkout = false) {
    if (!isLoaded || message || lock.current || checkingOut) return;
    lock.current = true;
    if (!addItem(product.id, quantity)) {
      lock.current = false;
      setFeedback("error");
      return;
    }
    if (checkout) {
      setFeedback(null);
      startCheckout(() => router.push("/checkout"));
      lock.current = false;
      return;
    }
    setFeedback("added");
  }

  const busy = feedback === "checkout" || feedback === "added";
  const label = feedback === "added" ? "Added to Bag ✓" : (message ?? "Add to Bag");
  return {
    purchase,
    label,
    feedback,
    disabled: !isLoaded || !!message || busy,
    remaining,
    inBag,
    totalCount,
  };
}

export const bagError = "Couldn’t update your bag. Check browser storage and try again.";

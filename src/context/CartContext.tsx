"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  useMemo,
  useCallback,
} from "react";
import { Product, CartItem, CartDetailItem, CartContextType } from "@/types";
import { cartChange, cartEvent } from "@/lib/analytics";

const STORAGE_KEY = "the_origin_cart";
const CART_UPDATE_EVENT = "the_origin_cart_update";
const UNAVAILABLE_KEY = "origin.bag.removed";

function removedFromBag() {
  try {
    return sessionStorage.getItem(UNAVAILABLE_KEY) === "yes";
  } catch {
    return false;
  }
}

export function useRemovedNotice() {
  const visible = useSyncExternalStore(subscribe, removedFromBag, () => false);
  function dismiss() {
    sessionStorage.removeItem(UNAVAILABLE_KEY);
    window.dispatchEvent(new Event(CART_UPDATE_EVENT));
  }
  return { visible, dismiss };
}

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => { };
  window.addEventListener("storage", callback);
  window.addEventListener(CART_UPDATE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CART_UPDATE_EVENT, callback);
  };
}

function emptySubscribe() {
  return () => { };
}

function getSnapshot(): string {
  if (typeof window === "undefined") return "[]";
  try {
    return localStorage.getItem(STORAGE_KEY) || "[]";
  } catch {
    return "[]";
  }
}

function getServerSnapshot(): string {
  return "[]";
}

function writeStorage(items: CartItem[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(CART_UPDATE_EVENT));
    return true;
  } catch {
    return false;
  }
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children, products }: { children: React.ReactNode; products: Product[] }) {
  // Sync with browser storage without cascading render side-effects
  const rawCartString = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Hydration indicator using idiomatic useSyncExternalStore pattern (no setState in effect)
  const isLoaded = useSyncExternalStore(emptySubscribe, () => true, () => false);

  // Parse and validate items against trusted catalogue (filtering out corrupt, negative, or unavailable items)
  const items: CartItem[] = useMemo(() => {
    try {
      const parsed = JSON.parse(rawCartString);
      if (!Array.isArray(parsed)) return [];
      const quantities = new Map<string, number>();
      for (const item of parsed) {
        if (!Number.isSafeInteger(item?.quantity) || item.quantity < 1) continue;
        // Older bags stored slugs. Merge both formats under the API ID.
        const product = products.find((p) => p.id === item.productId || p.slug === item.productId);
        if (product?.status !== "available") continue;
        quantities.set(product.id, Math.min(
          product.maxQuantity, (quantities.get(product.id) ?? 0) + item.quantity
        ));
      }
      return Array.from(quantities, ([productId, quantity]) => ({ productId, quantity }));
    } catch {
      return [];
    }
  }, [rawCartString, products]);

  // Persist only canonical IDs and valid quantities. Never restore a stale price
  // or let a removed quantity reappear after restocking. Skip stale tab snapshots.
  useEffect(() => {
    if (isLoaded && rawCartString !== JSON.stringify(items) && rawCartString === getSnapshot()) {
      // A catalogue page can normalize the bag before the customer opens it.
      // Carry only a notice to the bag, never the unavailable product or its price.
      try {
        const stored = JSON.parse(rawCartString);
        if (Array.isArray(stored) && stored.some(item =>
          typeof item?.productId === "string" && !products.some(product =>
            (product.id === item.productId || product.slug === item.productId) && product.status === "available"
          )
        )) sessionStorage.setItem(UNAVAILABLE_KEY, "yes");
      } catch {
        // Corrupt or inaccessible browser storage must not prevent normalization.
      }
      writeStorage(items);
    }
  }, [isLoaded, rawCartString, items, products]);

  const addItem = useCallback(
    (productId: string, quantity: number = 1): boolean => {
      if (!Number.isSafeInteger(quantity) || quantity < 1) return false;
      const product = products.find(
        (p) => p.id === productId || p.slug === productId
      );

      if (!product || product.status !== "available") {
        return false;
      }

      const currentItems = [...items];
      const existingIndex = currentItems.findIndex(
        (item) => item.productId === product.id
      );

      const nextQuantity = (currentItems[existingIndex]?.quantity ?? 0) + quantity;
      if (nextQuantity > product.maxQuantity) return false;
      if (existingIndex > -1) {
        currentItems[existingIndex] = {
          ...currentItems[existingIndex],
          quantity: nextQuantity,
        };
      } else {
        currentItems.push({ productId: product.id, quantity });
      }

      // A change in another tab must never be overwritten by a stale Buy Now click.
      if (getSnapshot() !== rawCartString) return false;
      const saved = writeStorage(currentItems);
      if (saved) cartChange(product, quantity);
      return saved;
    },
    [items, products, rawCartString]
  );

  // Update quantity (strictly enforcing quantity >= 1; removal is handled by removeItem)
  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      const product = products.find((p) => p.id === productId);
      if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > product.maxQuantity) return;
      const next = items.map((item) => {
        if (item.productId === productId) {
          return { ...item, quantity };
        }
        return item;
      });
      const previous = items.find((item) => item.productId === productId);
      if (writeStorage(next) && previous) cartChange(product, quantity - previous.quantity);
    },
    [items, products]
  );

  // Remove item
  const removeItem = useCallback(
    (productId: string) => {
      const next = items.filter((item) => item.productId !== productId);
      const removed = items.find((item) => item.productId === productId);
      const product = products.find((p) => p.id === productId);
      if (writeStorage(next) && removed && product) cartChange(product, -removed.quantity);
    },
    [items, products]
  );

  // Keep this callback stable for checkout recovery. Only an explicit bag
  // removal supplies lines, never the automatic clear after an order.
  const clearCart = useCallback((removed?: CartDetailItem[]) => {
    if (writeStorage([]) && removed?.length) cartEvent("remove_from_cart", removed);
  }, []);

  // Calculate trusted totals and item details strictly from verified catalogue
  const { cartDetails, totalCount, subtotal, formattedSubtotal } = useMemo(() => {
    const details: CartDetailItem[] = [];
    let count = 0;
    let subtotalPaisa = 0;

    for (const item of items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product || product.status !== "available") {
        continue;
      }

      const unitPrice = product.unitPrice;
      const linePaisa = Math.round(unitPrice * 100) * item.quantity;

      count += item.quantity;
      subtotalPaisa += linePaisa;

      details.push({
        product,
        quantity: item.quantity,
        unitPrice,
        lineTotal: linePaisa / 100,
      });
    }

    const sum = subtotalPaisa / 100;

    return {
      cartDetails: details,
      totalCount: count,
      subtotal: sum,
      formattedSubtotal: `Rs. ${sum.toLocaleString("en-PK")}`,
    };
  }, [items, products]);

  const value: CartContextType = {
    products,
    items,
    cartDetails,
    totalCount,
    subtotal,
    formattedSubtotal,
    isLoaded,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextType {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

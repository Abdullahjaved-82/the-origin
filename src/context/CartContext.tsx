"use client";

import React, {
  createContext,
  useContext,
  useSyncExternalStore,
  useMemo,
  useCallback,
} from "react";
import { CartItem, CartDetailItem, CartContextType } from "@/types";
import { ALL_PRODUCTS } from "@/data/products";

const STORAGE_KEY = "the_origin_cart";
const CART_UPDATE_EVENT = "the_origin_cart_update";

/**
 * Extracts numeric value from formatted price strings (e.g. "Rs. 1,250" -> 1250)
 * solely using trusted product catalogue data.
 */
export function parseNumericPrice(priceString: string): number {
  if (!priceString) return 0;
  // Match numeric portion (e.g. "1,250" or "1,250.00"), ignoring preceding "Rs."
  const match = priceString.match(/(\d[\d,]*(\.\d+)?)/);
  if (!match) return 0;
  const cleanNumber = match[1].replace(/,/g, "");
  const value = parseFloat(cleanNumber);
  return isNaN(value) ? 0 : value;
}

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(CART_UPDATE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CART_UPDATE_EVENT, callback);
  };
}

function emptySubscribe() {
  return () => {};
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

function writeStorage(items: CartItem[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(CART_UPDATE_EVENT));
  } catch {
    // Graceful storage quota fallback
  }
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  // Sync with browser storage without cascading render side-effects
  const rawCartString = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  
  // Hydration indicator using idiomatic useSyncExternalStore pattern (no setState in effect)
  const isLoaded = useSyncExternalStore(emptySubscribe, () => true, () => false);

  // Parse and validate items against trusted catalogue (filtering out corrupt, negative, or unavailable items)
  const items: CartItem[] = useMemo(() => {
    try {
      const parsed = JSON.parse(rawCartString);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((item) => {
          if (
            typeof item === "object" &&
            item !== null &&
            typeof item.productId === "string" &&
            typeof item.quantity === "number" &&
            !isNaN(item.quantity) &&
            item.quantity >= 1
          ) {
            return {
              productId: item.productId,
              quantity: Math.max(1, Math.floor(item.quantity)),
            };
          }
          return null;
        })
        .filter(
          (item): item is CartItem =>
            item !== null &&
            ALL_PRODUCTS.some(
              (p) =>
                (p.id === item.productId || p.slug === item.productId) &&
                p.status === "available" &&
                !p.isComingSoon
            )
        );
    } catch {
      return [];
    }
  }, [rawCartString]);

  // Add item: enforces product existence and availability
  const addItem = useCallback(
    (productId: string, quantity: number = 1): boolean => {
      const safeQty = Math.max(1, Math.floor(quantity));
      if (isNaN(safeQty) || safeQty < 1) return false;

      const product = ALL_PRODUCTS.find(
        (p) => p.id === productId || p.slug === productId
      );

      // Block coming-soon or unavailable products
      if (!product || product.status !== "available" || product.isComingSoon) {
        return false;
      }

      const currentItems = [...items];
      const existingIndex = currentItems.findIndex(
        (item) => item.productId === product.id
      );

      if (existingIndex > -1) {
        currentItems[existingIndex] = {
          ...currentItems[existingIndex],
          quantity: currentItems[existingIndex].quantity + safeQty,
        };
      } else {
        currentItems.push({ productId: product.id, quantity: safeQty });
      }

      writeStorage(currentItems);
      return true;
    },
    [items]
  );

  // Update quantity (strictly enforcing quantity >= 1; removal is handled by removeItem)
  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      const safeQty = Math.max(1, Math.floor(quantity));
      const next = items.map((item) => {
        if (item.productId === productId) {
          return { ...item, quantity: safeQty };
        }
        return item;
      });
      writeStorage(next);
    },
    [items]
  );

  // Remove item
  const removeItem = useCallback(
    (productId: string) => {
      const next = items.filter((item) => item.productId !== productId);
      writeStorage(next);
    },
    [items]
  );

  // Clear cart
  const clearCart = useCallback(() => {
    writeStorage([]);
  }, []);

  // Calculate trusted totals and item details strictly from verified catalogue
  const { cartDetails, totalCount, subtotal, formattedSubtotal } = useMemo(() => {
    const details: CartDetailItem[] = [];
    let count = 0;
    let sum = 0;

    for (const item of items) {
      const product = ALL_PRODUCTS.find((p) => p.id === item.productId);
      if (!product || product.status !== "available" || product.isComingSoon) {
        continue;
      }

      const unitPrice = parseNumericPrice(product.price);
      const lineTotal = unitPrice * item.quantity;

      count += item.quantity;
      sum += lineTotal;

      details.push({
        product,
        quantity: item.quantity,
        unitPrice,
        lineTotal,
      });
    }

    const formatted = sum > 0 ? `Rs. ${sum.toLocaleString()}` : "Rs. 0";

    return {
      cartDetails: details,
      totalCount: count,
      subtotal: sum,
      formattedSubtotal: formatted,
    };
  }, [items]);

  const value: CartContextType = {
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

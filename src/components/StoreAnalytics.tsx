"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { productList, stopAnalytics, syncAnalytics, whatsappClick, type ListId } from "@/lib/analytics";
import { subscribeConsent } from "@/lib/analyticsConsent";
import type { Product } from "@/types";

export function StoreAnalytics() {
  const path = usePathname();
  useEffect(() => {
    if (/^\/(admin|auth|track)(\/|$)/.test(path)) {
      stopAnalytics();
      return;
    }
    syncAnalytics();
    const unsubscribe = subscribeConsent(syncAnalytics);
    function clicked(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const placement = event.target.closest("[data-chat]")?.getAttribute("data-chat");
      if (placement === "floating" || placement === "footer") whatsappClick(placement);
    }
    document.addEventListener("click", clicked, true);
    return () => {
      unsubscribe();
      document.removeEventListener("click", clicked, true);
    };
  }, [path]);
  return null;
}

export function ListEvents({ list, products }: { list: ListId; products: Product[] }) {
  useEffect(() => {
    productList(list, products);
    function clicked(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest("a");
      if (link?.closest("[data-product-list]")?.getAttribute("data-product-list") !== list) return;
      const index = products.findIndex((p) => link.getAttribute("href") === "/products/" + p.slug);
      if (index >= 0) productList(list, products, index);
    }
    document.addEventListener("click", clicked, true);
    return () => document.removeEventListener("click", clicked, true);
  }, [list, products]);
  return null;
}

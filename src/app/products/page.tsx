import type { Metadata } from "next";
import { ShopPage, Collection } from "@/components/shopping/ShopPage";

export const metadata: Metadata = {
  title: "Complete Catalogue | The Origin",
  description:
    "Explore the complete collection of thoughtfully chosen essentials across skincare, haircare, makeup, and accessories.",
};

export default function ProductsPage() {
  return (
    <ShopPage>
      <Collection />
    </ShopPage>
  );
}

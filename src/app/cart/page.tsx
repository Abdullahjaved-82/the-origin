import { Storefront } from "@/components/Storefront";
import { Metadata } from "next";
import { Header } from "@/components/Header";
import { CategoryFooter } from "@/components/CategoryFooter";
import { CartView } from "@/components/CartView";

export const metadata: Metadata = {
  title: "Shopping Bag | The Origin",
  description:
    "Review your selected skincare essentials and proceed with your order.",
};

export default function CartPage() {
  return (
    <Storefront>
      {/* Universal Header with live cart count badge */}
      <Header />

      {/* Main Cart Content */}
      <main className="flex-1">
        <CartView />
      </main>

      {/* Universal Category Footer */}
      <CategoryFooter />
    </Storefront>
  );
}

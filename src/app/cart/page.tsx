import { Storefront } from "@/components/Storefront";
import { Header, Footer as CategoryFooter } from "@/components/WebsiteChrome";
import { CartView } from "@/components/CartView";
import "@/components/orders/orders.css";
import "./bag.css";

export const metadata = {
  title: "Shopping Bag | The Origin",
  robots: { index: false, follow: false },
  description: "Review your selected skincare essentials and proceed with your order.",
};

export default function CartPage() {
  return (
    <Storefront>
      <Header />
      <main className="order-page bag-page">
        <CartView />
      </main>
      <CategoryFooter chat={false} inlineConsent />
    </Storefront>
  );
}

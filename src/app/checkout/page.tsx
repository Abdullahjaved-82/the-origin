import { Storefront } from "@/components/Storefront";
import { Header } from "@/components/Header";
import { Checkout } from "./Checkout";

export const metadata = { title: "Checkout | The Origin", robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return (
    <Storefront>
      <Header />
      <Checkout />
    </Storefront>
  );
}

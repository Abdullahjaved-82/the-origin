import { Storefront } from "@/components/Storefront";
import { OrderHeader } from "@/components/orders/OrderParts";
import { Checkout } from "./Checkout";
import { Suspense } from "react";
import { CheckoutPreferences } from "@/components/WebsiteChrome";
import "@/components/orders/orders.css";
import "./checkout.css";

export const metadata = { title: "Checkout | The Origin", robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return (
    <Storefront>
      <OrderHeader checkout />
      <Checkout />
      <Suspense fallback={null}><CheckoutPreferences /></Suspense>
    </Storefront>
  );
}

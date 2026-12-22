import { OrderHeader } from "@/components/orders/OrderParts";
import { Tracking } from "./Tracking";
import "@/components/orders/orders.css";
import "./tracking.css";

export const metadata = {
  title: "Your order | The Origin",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default function TrackPage() {
  return (
    <>
      <OrderHeader />
      <main className="order-page tracking-page">
        <Tracking />
      </main>
    </>
  );
}

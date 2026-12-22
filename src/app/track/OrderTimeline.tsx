import { orderDate, type Receipt, type Status } from "@/lib/orders";

const stages = ["pending", "confirmed", "processing", "shipped", "delivered"] as const;
type Step = Status | "refunded";
const names: Record<Step, string> = {
  pending: "Order placed",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
  refunded: "Refunded",
};
const paths: Record<Step, string> = {
  pending: "M5 7h14l1 14H4L5 7Zm4 2V6a3 3 0 0 1 6 0v3",
  confirmed: "m4 12 5 5L20 6",
  processing: "m3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5M12 12v10M7.5 4.5l9 5",
  shipped:
    "M3 17H2V5h13v12H8m7-9h4l3 5v4h-2m-5 0h1M8 18a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0Zm12.4 0a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0Z",
  delivered: "m2 11 10-9 10 9M5 9v12h14V9m-10 5 2 2 4-5",
  cancelled: "M5 5l14 14M19 5 5 19",
  returned: "M8 4 3 9l5 5M3 9h12a5 5 0 0 1 0 10H9",
  refunded: "M5 8H3V3m0 5a9 9 0 1 1 0 8m5-4 3 3 5-6",
};

function timeline(order: Receipt) {
  const current: Step = order.paymentStatus === "refunded" ? "refunded" : order.status;
  const events: { step: Step; at?: string; baseline?: boolean }[] = [];
  for (const entry of order.history) {
    const step =
      entry.paymentStatus === "refunded"
        ? "refunded"
        : entry.status === "packed"
          ? "processing"
          : entry.status;
    if (!Object.hasOwn(names, step)) continue;
    const baseline = entry.event === "Existing order at migration";
    if (baseline && step === "pending") continue;
    events.push({ step: step as Step, at: entry.at, baseline });
  }
  if (events[0]?.step !== "pending") events.unshift({ step: "pending", at: order.createdAt });
  if (events.at(-1)?.step !== current) events.push({ step: current });
  const position = stages.findIndex((s) => s === current);
  const index = events.length - 1;
  if (position >= 0) {
    for (const step of stages.slice(position + 1)) events.push({ step });
  }
  return { events, index };
}

export function OrderTimeline({ order }: { order: Receipt }) {
  const { events, index } = timeline(order);
  return (
    <ol className="order-timeline" aria-label="Order progress">
      {events.map(({ step, at, baseline }, i) => (
        <li
          key={step + i}
          aria-current={i === index ? "step" : undefined}
          data-phase={i < index ? "done" : i === index ? "current" : "future"}
        >
          <span className="milestone">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d={paths[step]} />
            </svg>
          </span>
          <div>
            <strong>{names[step]}</strong>
            {i > index ? (
              <span className="sr-only"> — upcoming</span>
            ) : (
              at && (
                <time dateTime={at}>
                  {baseline ? "Recorded " : ""}
                  {orderDate(at).replace(", ", "\n")} PKT
                </time>
              )
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

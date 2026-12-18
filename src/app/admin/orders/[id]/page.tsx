import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderHistory, OrderSummary } from "@/components/OrderSummary";
import { orderDate, type AdminOrder } from "@/lib/orders";
import { AdminPageFrame, StatusPill } from "../../AdminShell";
import { request } from "../../api";
import { OrderForm } from "./OrderForm";

export const metadata = { title: "Order details | The Origin", robots: { index: false, follow: false } };
type Props = { params: Promise<{ id: string }> };

async function Detail({ params }: Props) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const result = await request<{ data: AdminOrder }>("/api/admin/orders/" + id);
  if (!result.ok) {
    if (result.status === 404) notFound();
    return (
      <p role="alert">
        {result.message}{" "}
        <Link className="underline" href="/admin/orders">
          Back to orders
        </Link>
      </p>
    );
  }
  const order = result.data.data;
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Link className="py-3 text-sm underline" href="/admin/orders">
        All orders
      </Link>
      <header className="border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="font-serif text-3xl wrap-anywhere sm:text-4xl">{order.reference}</h1>
          <StatusPill status={order.status} />
        </div>
        <p className="mt-3 text-sm text-text-secondary">
          {orderDate(order.createdAt)} PKT · Cash on Delivery · {order.paymentStatus}
        </p>
      </header>
      <div className="grid items-start gap-10 xl:grid-cols-2">
        <div className="min-w-0 space-y-8">
          <section className="space-y-3 text-sm leading-6 wrap-anywhere">
            <h2 className="font-serif text-3xl">Delivery details</h2>
            <address className="not-italic">
              {order.name}
              <br />
              <a className="underline" href={"tel:" + order.phone}>
                {order.phone}
              </a>
              {order.email && <p>{order.email}</p>}
              <p className="mt-3">
                {[
                  order.address_line1,
                  order.address_line2,
                  order.city,
                  order.province_or_territory,
                  order.postal_code,
                  "Pakistan",
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </address>
            {order.notes && (
              <p className="border-l-2 border-brand-accent pl-4 whitespace-pre-wrap">
                Order notes · {order.notes}
              </p>
            )}
          </section>
          <OrderForm
            key={order.status + order.paymentStatus}
            id={id}
            status={order.status}
            paymentStatus={order.paymentStatus}
          />
          <OrderHistory order={order} />
        </div>
        <div className="min-w-0 border border-border bg-canvas-subtle p-5 sm:p-7">
          <OrderSummary order={order} />
        </div>
      </div>
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <AdminPageFrame current="orders">
      <Detail {...props} />
    </AdminPageFrame>
  );
}

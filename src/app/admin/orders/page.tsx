import Link from "next/link";
import { buttonClass, fieldClass, orderDate, pkr, statuses, type AdminOrder } from "@/lib/orders";
import { AdminHeading, AdminPageFrame, StatusPill } from "../AdminShell";
import { request } from "../api";

export const metadata = { title: "Orders | The Origin", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
type Row = Pick<
  AdminOrder,
  "id" | "name" | "city" | "reference" | "createdAt" | "status" | "paymentStatus" | "total"
>;

async function Orders({ searchParams }: Props) {
  const params = await searchParams;
  const search = typeof params.search === "string" ? params.search.trim() : "";
  const status = statuses.find((s) => s === params.status) ?? "";
  const page = Math.min(1000000, Math.max(1, Math.floor(Number(params.page)) || 1));
  const query = (n: number) =>
    "?" + new URLSearchParams({ search, ...(status && { status }), page: String(n) });
  const result = await request<{ data: Row[]; more: boolean }>("/api/admin/orders" + query(page));
  return (
    <div className="mx-auto max-w-6xl">
      <AdminHeading
        kicker="Fulfilment"
        title="Orders"
        action={
          <Link href="/admin/settings/delivery" className="text-sm underline">
            Delivery settings
          </Link>
        }
      />
      <form className="my-7 grid items-end gap-4 text-sm lg:grid-cols-[1fr_1fr_auto_auto]">
        <label>
          Order reference
          <input
            className={fieldClass}
            name="search"
            type="search"
            pattern={"[A-Za-z0-9\\-]*"}
            maxLength={40}
            defaultValue={search}
            placeholder="OR-…"
          />
        </label>
        <label>
          Order status
          <select className={fieldClass} name="status" defaultValue={status}>
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <button className={buttonClass}>Filter</button>
        <Link className="py-4 text-center underline" href="/admin/orders">
          Reset
        </Link>
      </form>
      {!result.ok ? (
        <p role="alert">Unable to load orders. Check your filters and try again.</p>
      ) : (
        <>
          {!result.data.data.length && <p className="bg-canvas-subtle p-6">No orders found.</p>}
          <ul className="divide-y divide-border border-y border-border">
            {result.data.data.map((row) => (
              <li key={row.id}>
                <Link
                  href={"/admin/orders/" + row.id}
                  className="grid items-center gap-3 px-3 py-5 text-sm hover:bg-canvas-subtle sm:grid-cols-2 xl:grid-cols-[1.3fr_1fr_auto_1fr]"
                >
                  <div>
                    <strong className="font-medium underline underline-offset-4">{row.reference}</strong>
                    <p className="mt-2 text-xs text-text-secondary">{orderDate(row.createdAt)}</p>
                  </div>
                  <div className="wrap-anywhere">
                    {row.name}
                    <p className="mt-1 text-text-secondary">{row.city}</p>
                  </div>
                  <div>
                    <StatusPill status={row.status} />
                  </div>
                  <div className="tabular-nums sm:text-right">
                    {pkr(row.total)}
                    <p className="mt-1 text-xs text-text-secondary">COD · {row.paymentStatus}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <nav aria-label="Orders pages" className="mt-6 flex items-center gap-6 text-sm">
            {page > 1 && (
              <Link className="py-3 underline" href={query(page - 1)}>
                Previous
              </Link>
            )}
            Page {page}
            {result.data.more && (
              <Link className="py-3 underline" href={query(page + 1)}>
                Next
              </Link>
            )}
          </nav>
        </>
      )}
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <AdminPageFrame current="orders">
      <Orders {...props} />
    </AdminPageFrame>
  );
}

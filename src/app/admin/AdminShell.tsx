import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { logout } from "./actions";
import { RenewSession } from "./RenewSession";
import { readAdmin } from "./session";

/** Shared admin navigation. `current` marks the active item for assistive tech. */
type Section = "dashboard" | "products" | "inventory" | "orders" | "delivery" | "website";

export function AdminSidebar({ current }: { current: Section }) {
  const items = [
    {
      key: "dashboard" as const,
      href: "/admin",
      label: "Dashboard",
      icon: <path d="M1 1h6v6H1zM10 1h6v6h-6zM1 10h6v6H1zM10 10h6v6h-6z" />,
    },
    {
      key: "products" as const,
      href: "/admin/products",
      label: "Products",
      icon: <path d="M2 5h14v10H2zM2 5l2-3h12l2 3M7 9h4" />,
    },
    {
      key: "inventory" as const,
      href: "/admin/inventory",
      label: "Inventory",
      icon: <path d="M2 3h12v12H2zM2 8h12M8 3v12" />,
    },
    { key: "orders", href: "/admin/orders", label: "Orders",
      icon: <path d="M3 1h11v15H3zM5 5h7M5 8h7M5 11h4" /> },
    { key:"website",href:"/admin/settings/website",label:"Website settings",
      icon:<path d="M1 2h15v13H1zM1 6h15M6 6v9"/> },
    { key: "delivery", href: "/admin/settings/delivery", label: "Delivery",
      icon: <path d="M1 3h9v9H1zM10 6h3l3 4v2h-6M6 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0M15 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0" /> },
  ];

  return (
    <aside className="flex flex-wrap items-center justify-between gap-5 bg-brand-primary px-6 py-5 text-canvas md:flex-col md:items-stretch md:justify-start md:py-10">
      <Logo href="" orientation="horizontal" showTagline={false} size="lg" variant="light" />
      <nav
        aria-label="Admin"
        className="order-last flex w-full flex-wrap gap-2 border-t border-canvas/20 pt-5 text-sm md:order-none md:mt-7 md:flex-col md:pt-8"
      >
        {items.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            aria-current={current === item.key ? "page" : undefined}
            className={
              current === item.key
                ? "flex items-center gap-3 bg-brand-accent/40 px-4 py-3"
                : "flex items-center gap-3 px-4 py-3 text-canvas/80 hover:text-canvas"
            }
          >
            <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
              {item.icon}
            </svg>
            {item.label}
          </Link>
        ))}
        <Link href="/" prefetch={false} className="flex items-center gap-3 px-4 py-3 text-canvas/80 hover:text-canvas">
          <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
            <path d="M3 14 14 3M4 3h10v10" />
          </svg>
          Storefront
        </Link>
      </nav>
      <form action={logout} className="md:mt-auto md:border-t md:border-canvas/20 md:pt-5">
        <button type="submit" className="flex cursor-pointer items-center gap-3 py-3 text-sm hover:underline md:px-4">
          <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
            <path d="M8 2H2v14h6M7 9h10m-4-4 4 4-4 4" />
          </svg>
          Log out
        </button>
      </form>
    </aside>
  );
}

/**
 * Verifies the admin session and renders the page chrome.
 *
 * Every admin page goes through this, so an unauthenticated request is
 * redirected before any product data is fetched. The actual authorization is
 * still enforced by the API on every request; this only avoids rendering a
 * page that could not load.
 */
export async function AdminShell({
  current,
  children,
}: {
  current: Section;
  children: React.ReactNode;
}) {
  const admin = await readAdmin();
  if (admin.status === "refresh") return <RenewSession />;
  if (admin.status === 401 || admin.status === 403) redirect("/admin/login");
  if (admin.status !== 200) {
    return (
      <main className="grid min-h-dvh place-content-center gap-5 p-8 text-center">
        <h1 className="font-serif text-4xl">We couldn’t verify access.</h1>
        <form action="/admin"><button className="cursor-pointer underline">Try again</button></form>
        <form action={logout}><button className="cursor-pointer underline">Log out</button></form>
      </main>
    );
  }

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] bg-canvas text-brand-primary md:grid-cols-[16rem_1fr] md:grid-rows-1">
      <AdminSidebar current={current} />
      <main className="min-w-0 px-6 py-10 sm:p-12 lg:px-16 lg:py-14">{children}</main>
    </div>
  );
}

/** Suspense boundary so the session check streams instead of blocking the shell. */
export function AdminPageFrame({
  current,
  children,
}: {
  current: Section;
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <p role="status" className="grid min-h-dvh place-items-center">
          Checking access…
        </p>
      }
    >
      <AdminShell current={current}>{children}</AdminShell>
    </Suspense>
  );
}

/** Consistent page heading used by every admin screen. */
export function AdminHeading({
  kicker,
  title,
  description,
  action,
}: {
  kicker: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6 border-b border-border-subtle pb-7">
      <div className="min-w-0">
        <p className="text-[11px] font-medium tracking-[0.24em] text-text-secondary uppercase">{kicker}</p>
        <h1 className="mt-3 font-serif text-4xl font-medium sm:text-5xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-sm text-text-secondary">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

/** Small status pill shared by the product and inventory tables. */
export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    published: "bg-brand-accent/15 text-brand-primary border-brand-accent/40",
    draft: "bg-canvas-subtle text-text-secondary border-border",
    archived: "bg-canvas-subtle text-text-muted border-border-subtle",
  };
  return (
    <span
      className={`inline-flex items-center border px-2.5 py-1 text-[10px] font-medium tracking-[0.14em] uppercase ${
        styles[status] ?? styles.draft
      }`}
    >
      {status}
    </span>
  );
}

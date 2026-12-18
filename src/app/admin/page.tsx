import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { logout } from "./actions";
import { AdminSidebar } from "./AdminShell";
import { RenewSession } from "./RenewSession";
import { readAdmin } from "./session";

export const metadata: Metadata = {
  title: "Admin dashboard | The Origin",
  robots: { index: false, follow: false },
};

const shortcuts = [
  { href: "/admin/orders", title: "Orders", body: "Find an order, check delivery details and update its progress." },
  { href: "/admin/settings/delivery", title: "Delivery", body: "Set delivery charges, free shipping and Cash on Delivery availability." },
  {
    href: "/admin/products",
    title: "Products",
    body: "Create and edit catalogue entries, control publication, and open any product for stock.",
  },
  {
    href: "/admin/inventory",
    title: "Inventory",
    body: "Record opening counts and adjustments. Every change is kept in an append-only history.",
  },
];

async function Dashboard() {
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
      <AdminSidebar current="dashboard" />
      <main className="min-w-0 px-6 py-10 sm:p-12 lg:p-20">
        <div className="mx-auto max-w-5xl">
          <p className="text-[11px] font-medium tracking-[0.24em] text-text-secondary uppercase">Administration</p>
          <h1 className="mt-3 font-serif text-5xl font-medium sm:text-6xl">Dashboard</h1>
          <section className="mt-9 grid overflow-hidden border border-border-subtle bg-canvas-subtle lg:grid-cols-[3fr_2fr]">
            <div className="min-w-0 self-center px-7 py-10 sm:p-12">
              <h2 className="font-serif text-4xl">Welcome back</h2>
              <p className="mt-4 text-sm wrap-anywhere text-text-secondary">
                Signed in as <strong className="font-medium text-brand-primary">{admin.email ?? "Administrator"}</strong>
              </p>
              <p className="mt-8 flex items-center gap-2 text-xs font-medium">
                <span className="size-2 rounded-full bg-brand-accent" /> Administrator session active
              </p>
            </div>
            <div className="relative min-h-44 lg:min-h-72">
              <Image src="/images/hero/hero-skincare-collection.webp" alt="" fill
                sizes="(min-width: 1024px) 30vw, 100vw" className="object-cover" />
            </div>
          </section>

          <section className="mt-6 grid gap-4 sm:grid-cols-2">
            {shortcuts.map((shortcut) => (
              <Link
                key={shortcut.href}
                href={shortcut.href}
                className="group border border-border-subtle bg-surface p-6 transition-colors hover:border-brand-accent"
              >
                <h2 className="font-serif text-2xl group-hover:text-brand-primary">{shortcut.title}</h2>
                <p className="mt-2 text-sm text-text-secondary">{shortcut.body}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-[10px] font-medium tracking-[0.16em] uppercase">
                  Open
                  <svg width="16" height="12" viewBox="0 0 20 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                    <path d="M1 8h17m-6-6 6 6-6 6" />
                  </svg>
                </span>
              </Link>
            ))}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p role="status" className="grid min-h-dvh place-items-center">Checking access…</p>}>
      <Dashboard />
    </Suspense>
  );
}

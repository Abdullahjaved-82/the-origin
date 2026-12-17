import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { logout } from "./actions";
import { RenewSession } from "./RenewSession";
import { readAdmin } from "./session";

export const metadata: Metadata = {
  title: "Admin dashboard | The Origin",
  robots: { index: false, follow: false },
};

function Sidebar() {
  return (
    <aside className="flex flex-wrap items-center justify-between gap-5 bg-brand-primary px-6 py-5 text-canvas md:flex-col md:items-stretch md:justify-start md:py-10">
      <Logo href="" orientation="horizontal" showTagline={false} size="lg" variant="light" />
      <nav aria-label="Admin" className="order-last flex w-full gap-2 border-t border-canvas/20 pt-5 text-sm md:order-none md:mt-7 md:flex-col md:pt-8">
        <Link href="/admin" aria-current="page" className="flex items-center gap-3 bg-brand-accent/40 px-4 py-3">
          <svg width="17" height="17" fill="none" stroke="currentColor" aria-hidden="true">
            <path d="M1 1h6v6H1zM10 1h6v6h-6zM1 10h6v6H1zM10 10h6v6h-6z" />
          </svg>
          Dashboard
        </Link>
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
      <Sidebar />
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

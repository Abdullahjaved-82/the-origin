import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { readAdmin } from "../session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Admin sign in | The Origin",
  robots: { index: false, follow: false },
};

async function SignIn() {
  const admin = await readAdmin();
  if (admin.status === 200 || admin.status === "refresh") redirect("/admin");
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh bg-canvas text-brand-primary lg:grid-cols-[48%_1fr]">
      <section className="mx-auto flex w-full max-w-lg flex-col justify-between gap-12 px-7 py-9 sm:px-14 sm:py-12">
        <div><Logo orientation="horizontal" showTagline={false} size="lg" /></div>
        <div>
          <p className="flex items-center gap-3 text-[11px] font-medium tracking-[0.24em] text-text-secondary uppercase">
            <span className="h-px w-9 bg-brand-accent" />Administration
          </p>
          <h1 className="mt-4 font-serif text-6xl font-medium tracking-tight">Sign in</h1>
          <p className="mt-3 text-sm leading-relaxed text-text-secondary">
            Use your administrator account to continue.
          </p>
          <Suspense fallback={<p role="status" className="mt-9 text-sm">Checking access…</p>}>
            <SignIn />
          </Suspense>
        </div>
        <Link href="/" prefetch={false} className="flex w-fit items-center gap-3 text-sm text-text-secondary hover:text-brand-primary">
          <span aria-hidden="true">←</span> Back to storefront
        </Link>
      </section>
      <div className="relative hidden overflow-hidden bg-brand-accent lg:block" aria-hidden="true">
        <Image src="/images/hero/hero-skincare-collection.webp" alt="" fill sizes="52vw"
          loading="eager" className="object-cover object-[41%_center]" />
        <div className="absolute inset-0 flex items-end justify-center bg-linear-to-t from-brand-primary/70 via-transparent to-transparent pb-14">
          <p className="font-serif text-4xl text-canvas italic">Because you matter.</p>
        </div>
      </div>
    </main>
  );
}

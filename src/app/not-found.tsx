import { Suspense } from "react";
import { Storefront } from "@/components/Storefront";
import Link from "next/link";
import { Header, Footer as CategoryFooter } from "@/components/WebsiteChrome";

export const metadata = { title: "Page Not Found | The Origin" };

export default function NotFound() {
  return (
    <Suspense fallback={<p>Page Not Found</p>}>
      <Storefront>
      <Header />

      <main className="flex-1 flex items-center justify-center py-20 px-4 sm:px-6 lg:px-12 text-center">
        <div className="max-w-md space-y-6">
          <span className="text-xs tracking-[0.28em] text-brand-accent uppercase font-sans font-medium">
            Error 404
          </span>

          <h1 className="font-serif text-4xl sm:text-5xl font-normal text-brand-primary tracking-tight">
            Page Not Found
          </h1>

          <p className="font-serif italic text-base sm:text-lg text-text-secondary font-light">
            A considered departure.
          </p>

          <p className="text-sm text-text-secondary leading-relaxed font-sans">
            The category or product you are looking for is not part of our current collection.
          </p>

          <div className="pt-4">
            <Link
              href="/"
              className="inline-block bg-brand-primary text-canvas hover:bg-brand-primary-hover px-7 py-3.5 text-xs tracking-[0.22em] font-medium uppercase transition-all duration-200 shadow-sm"
            >
              Return to Homepage
            </Link>
          </div>
        </div>
      </main>

      <CategoryFooter />
      </Storefront>
    </Suspense>
  );
}

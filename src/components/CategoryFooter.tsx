import Link from "next/link";
import { NAV_ITEMS } from "@/data/products";

export function CategoryFooter() {
  return (
    <footer className="w-full bg-brand-accent py-5 px-3 sm:px-4 text-center">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-6 gap-y-2 text-white/95 text-xs sm:text-[13px] tracking-[0.22em] sm:tracking-[0.25em] font-medium uppercase font-sans">
        {NAV_ITEMS.map((item, index) => (
          <span key={item.label} className="inline-flex items-center">
            <Link
              href={item.href}
              className="hover:text-canvas transition-colors duration-200 py-1"
            >
              {item.label}
            </Link>
            {index < NAV_ITEMS.length - 1 && (
              <span className="ml-3 sm:ml-6 text-white/50 select-none hidden min-[400px]:inline">/</span>
            )}
          </span>
        ))}
      </div>
    </footer>
  );
}

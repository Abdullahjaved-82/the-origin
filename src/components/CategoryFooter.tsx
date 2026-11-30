import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BackToTop } from "@/components/BackToTop";
import { CopyrightYear } from "@/components/CopyrightYear";
import { CATEGORIES } from "@/data/categories";

/**
 * Configurable WhatsApp contact number for Cloudora Tech (e.g. "1234567890").
 * Left empty until the client provides their official contact number — the
 * contact action is omitted entirely while unset rather than rendered inert.
 */
const CLOUDORA_WHATSAPP_NUMBER: string = "";

/**
 * Editorial footer for The Origin.
 *
 * Rendered as a Server Component: all markup, links and copy ship as static
 * HTML. The only client-side concerns are isolated into two small children —
 * `CopyrightYear` (dynamic year, which cannot be read during prerender under
 * `cacheComponents`) and `BackToTop` (scroll interaction).
 *
 * Type contrast note: `--text-muted` and `--brand-accent` fall below 4.5:1 on
 * the `canvas-subtle` background, so body and link text use `text-secondary`
 * (5.67:1) and headings use `text-brand-primary` (10.3:1). Restraint here comes
 * from size, tracking and hairline rules rather than from low-contrast grey.
 */

const footerLinkClass =
  "text-[13px] leading-relaxed text-text-secondary hover:text-brand-primary transition-colors duration-200 inline-block py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent";

function FooterColumnHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-[11px] tracking-[0.2em] uppercase font-sans font-medium text-brand-primary">
      {children}
    </h3>
  );
}

export function CategoryFooter() {
  return (
    <footer
      className="w-full bg-canvas-subtle text-text-primary border-t border-border selection:bg-brand-accent/20 selection:text-brand-primary"
      aria-labelledby="footer-heading"
    >
      <h2 id="footer-heading" className="sr-only">
        The Origin Footer
      </h2>

      {/* ── Main footer content ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-12 gap-10 sm:gap-12 lg:gap-10">
          {/* Brand */}
          <div className="md:col-span-3 lg:col-span-5 space-y-5">
            <div className="inline-block">
              <Logo variant="default" size="md" />
            </div>

            <p className="text-[13px] sm:text-sm text-text-secondary font-sans leading-relaxed max-w-sm">
              Thoughtfully presented skincare and beauty essentials, created to
              make everyday self-care feel meaningful.
            </p>

            <p className="text-[11px] tracking-[0.2em] uppercase font-sans font-medium text-brand-primary pt-1">
              Care that feels like you.
            </p>
          </div>

          {/* The Collection */}
          <nav aria-label="The Collection" className="lg:col-span-2 space-y-4">
            <FooterColumnHeading>The Collection</FooterColumnHeading>

            <ul className="space-y-1.5">
              {CATEGORIES.map((category) => (
                <li key={category.slug}>
                  <Link href={`/${category.slug}`} className={footerLinkClass}>
                    {category.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/products"
                  className={`${footerLinkClass} text-brand-primary font-medium`}
                >
                  All Products
                </Link>
              </li>
            </ul>
          </nav>

          {/* Customer Care */}
          <div className="lg:col-span-3 space-y-4">
            <FooterColumnHeading>Customer Care</FooterColumnHeading>

            <ul className="space-y-1.5">
              <li>
                <Link href="/cart" className={footerLinkClass}>
                  Shopping Bag
                </Link>
              </li>
            </ul>

            <dl className="space-y-3 pt-4 mt-1 border-t border-border-subtle">
              <div>
                <dt className="text-[11px] tracking-[0.16em] uppercase font-sans text-brand-primary">
                  Order Inquiries
                </dt>
                <dd className="text-[13px] text-text-secondary font-sans leading-relaxed mt-0.5">
                  Client support opens with public dispatch
                </dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-[0.16em] uppercase font-sans text-brand-primary">
                  Shipping &amp; Delivery
                </dt>
                <dd className="text-[13px] text-text-secondary font-sans leading-relaxed mt-0.5">
                  Nationwide delivery on launch collection
                </dd>
              </div>
            </dl>
          </div>

          {/* Discover */}
          <nav aria-label="Discover" className="lg:col-span-2 space-y-4">
            <FooterColumnHeading>Discover</FooterColumnHeading>

            <ul className="space-y-1.5">
              <li>
                <Link href="/" className={footerLinkClass}>
                  The Origin
                </Link>
              </li>
              <li>
                <Link href="/#collection" className={footerLinkClass}>
                  First Essentials
                </Link>
              </li>
              <li>
                <Link href="/products" className={footerLinkClass}>
                  Catalogue
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </div>

      {/* ── Bottom bar ── */}
      <div className="border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-6">
          <p className="text-[11px] tracking-[0.1em] text-text-secondary font-sans text-center sm:text-left">
            &copy; <CopyrightYear /> THE ORIGIN. All rights reserved.
          </p>

          <p className="text-[10px] tracking-[0.24em] uppercase text-brand-primary font-sans font-medium text-center">
            Because You Matter
          </p>

          <div className="sm:text-right">
            <BackToTop />
          </div>
        </div>
      </div>

      {/* ── Developer credit ── */}
      <div className="border-t border-border-subtle">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-4 flex flex-wrap items-center justify-center sm:justify-end gap-x-3 gap-y-2">
          <p className="text-[11px] text-text-secondary font-sans">
            Website developed by{" "}
            <span className="font-medium text-brand-primary">Cloudora Tech</span>
          </p>

          {CLOUDORA_WHATSAPP_NUMBER && (
            <>
              <span
                className="hidden sm:inline text-border select-none"
                aria-hidden="true"
              >
                /
              </span>
              <a
                href={`https://wa.me/${CLOUDORA_WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-text-secondary hover:text-brand-primary font-sans underline underline-offset-2 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                aria-label="Contact Cloudora Tech on WhatsApp"
              >
                Contact us
              </a>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}

// Named alias for convenience
export { CategoryFooter as Footer };

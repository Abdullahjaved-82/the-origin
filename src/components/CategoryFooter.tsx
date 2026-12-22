import { defaultSections, type Website, type PolicyLink } from "@/lib/website";
import Link from "next/link";
import { Logo } from "./Logo";
import { BackToTop } from "./BackToTop";
import { CopyrightYear } from "./CopyrightYear";
import { CATEGORIES } from "@/data/categories";
import "./footer.css";

const icons = {
  instagram:
    "M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 7h.1",
  facebook: "M14 22V13h3l.5-4H14V7q0-2 2-2h2V2h-3q-5 0-5 5v2H7v4h3v9",
  tiktok: "M14 3h3q0 4 4 4v4q-2 0-4-2v7a6 6 0 1 1-7-6v4a2.4 2.4 0 1 0 3 2V3z",
  youtube: "M3 6Q12 4 21 6q2 6 0 12-9 2-18 0-2-6 0-12M10 9l5 3-5 3z",
};
export function CategoryFooter({
  content = defaultSections(),
  policies = [],
}: {
  content?: Website;
  policies?: PolicyLink[];
}) {
  const { contact, social, footer } = content;
  return (
    <footer className="origin-footer">
      <div className="footer-main">
        <div>
          <Logo size="lg" orientation="horizontal" variant="light" />
          {footer.description && <p>{footer.description}</p>}
          <div className="flex gap-4 mt-4">
            {(Object.keys(icons) as (keyof typeof icons)[]).map(
              (network) =>
                social[network] && (
                  <a
                    key={network}
                    aria-label={network}
                    href={social[network]}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <svg
                      aria-hidden
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    >
                      <path d={icons[network]} />
                    </svg>
                  </a>
                ),
            )}
          </div>
        </div>
        <nav aria-label="Shop">
          <h2>Shop</h2>
          <Link href="/products">Shop All</Link>
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={"/" + c.slug}>
              {c.name}
            </Link>
          ))}
        </nav>
        <nav aria-label="Discover">
          <h2>Discover</h2>
          {content.featured.enabled && (
            <Link href="/#collection">
              {content.featured.title === "The First Essentials"
                ? "First Essentials"
                : content.featured.title}
            </Link>
          )}
          {content.ritual.enabled && (
            <Link href="/#ritual">
              {content.ritual.title} {content.ritual.emphasis}
            </Link>
          )}
          {content.story.enabled && (
            <Link href="/#story">
              {content.story.title === "Our philosophy" ? "Our Philosophy" : content.story.title}
            </Link>
          )}
          {policies.map((p) => (
            <Link key={p.slug} prefetch={false} href={"/policies/" + p.slug}>
              {p.title}
            </Link>
          ))}
          <Link href="/cart">Shopping Bag</Link>
        </nav>
        <div>
          <h2>Customer care</h2>
          {Object.values(contact).some(Boolean) && (
            <address className="grid gap-2 mb-4 not-italic wrap-anywhere whitespace-pre-line">
              {contact.name && <strong>{contact.name}</strong>}
              {contact.email && <a href={"mailto:" + contact.email}>{contact.email}</a>}
              {contact.phone && (
                <a href={"tel:" + contact.phone.replace(/[^+\d]/g, "")}>{contact.phone}</a>
              )}
              {contact.whatsapp && (
                <a href={"https://wa.me/" + contact.whatsapp} rel="noopener noreferrer" target="_blank">
                  WhatsApp +{contact.whatsapp}
                </a>
              )}
              {contact.address && <span>{contact.address}</span>}
              {contact.hours && <span>{contact.hours}</span>}
            </address>
          )}
          <details>
            <summary>Track an order</summary>
            <p>
              Open the private tracking link saved from your order confirmation. Your order number alone
              cannot open this page.
            </p>
          </details>
          <details>
            <summary>Shipping &amp; delivery</summary>
            <p>
              Enter your delivery address in Pakistan at checkout. Your final bill shows delivery
              charges before you place the order.
            </p>
          </details>
        </div>
      </div>
      <div className="footer-end">
        <span>
          © <CopyrightYear /> {footer.copyright || contact.name || "The Origin"}
        </span>
        <span>Website developed by Cloudora Tech</span>
        <BackToTop />
      </div>
    </footer>
  );
}
export { CategoryFooter as Footer };

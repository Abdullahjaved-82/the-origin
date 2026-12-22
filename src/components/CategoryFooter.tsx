import { defaultSections, type Website, type PolicyLink } from "@/lib/website";
import Link from "next/link";
import { Logo } from "./Logo";
import { BackToTop } from "./BackToTop";
import { CookiePreferences } from "./CookiePreferences";
import { CopyrightYear } from "./CopyrightYear";
import { CATEGORIES } from "@/data/categories";
import { formatContactPhone, normalizeContactPhone } from "@/lib/contactPhone";
import "./footer.css";

const icons = {
  instagram:
    "M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 7h.1",
  facebook: "M14 22V13h3l.5-4H14V7q0-2 2-2h2V2h-3q-5 0-5 5v2H7v4h3v9",
  tiktok: "M14 3h3q0 4 4 4v4q-2 0-4-2v7a6 6 0 1 1-7-6v4a2.4 2.4 0 1 0 3 2V3z",
  youtube: "M3 6Q12 4 21 6q2 6 0 12-9 2-18 0-2-6 0-12M10 9l5 3-5 3z",
};

const contactIcons = {
  email: "M3 5h18v14H3zM3 6l9 7 9-7",
  phone: "M8 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-4l-5-2-2 2a12 12 0 0 1-6-6l2-2-2-5Z",
  whatsapp: "M3 21l1.3-4.6A9 9 0 1 1 8 20l-5 1ZM9 8l1.4 2-1 1c.8 1.5 2 2.7 3.6 3.5l1-1 2 1.3c.1 1-.7 1.7-1.8 1.6-3.4-.4-6.7-3.7-7.1-7.1C7 8.2 8 7.5 9 8Z",
};

function ContactIcon({ icon }: { icon: keyof typeof contactIcons }) {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={contactIcons[icon]} />
    </svg>
  );
}

export function CategoryFooter({
  content = defaultSections(),
  policies = [],
  inlineConsent = false,
}: {
  content?: Website;
  policies?: PolicyLink[];
  inlineConsent?: boolean;
}) {
  const { contact, social, footer } = content;
  const name = contact.name.trim();
  const distinctName = /^the\s+origin$/i.test(name) ? "" : name;
  const phone = normalizeContactPhone(contact.phone);
  const whatsapp = normalizeContactPhone(contact.whatsapp);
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
          {(distinctName || contact.email || phone || whatsapp || contact.address || contact.hours) && (
            <address className="footer-contact grid gap-2 mb-4 not-italic wrap-anywhere whitespace-pre-line">
              {distinctName && <strong>{distinctName}</strong>}
              {contact.email && (
                <a href={"mailto:" + contact.email}>
                  <ContactIcon icon="email" />
                  <span>{contact.email}</span>
                </a>
              )}
              {phone && (
                <a href={"tel:+" + phone}>
                  <ContactIcon icon="phone" />
                  <span>{formatContactPhone(phone, contact.phone)}</span>
                </a>
              )}
              {whatsapp && (
                <a data-chat="footer" href={"https://wa.me/" + whatsapp} rel="noopener noreferrer" target="_blank">
                  <ContactIcon icon="whatsapp" />
                  <span>Chat on WhatsApp</span>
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
        {process.env.NEXT_PUBLIC_GA_ID && (
          <CookiePreferences privacyPublished={policies.some((p) => p.slug === "privacy")} inline={inlineConsent} />
        )}
        <BackToTop />
      </div>
    </footer>
  );
}
export { CategoryFooter as Footer };

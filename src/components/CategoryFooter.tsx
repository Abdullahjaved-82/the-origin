import Link from "next/link";
import { Logo } from "./Logo";
import { BackToTop } from "./BackToTop";
import { CopyrightYear } from "./CopyrightYear";
import { CATEGORIES } from "@/data/categories";
import "./footer.css";

export function CategoryFooter() {
  return (
    <footer className="origin-footer">
      <div className="footer-main">
        <div>
          <Logo size="lg" orientation="horizontal" variant="light" />
          <p>Everyday skincare and beauty essentials for a simpler, more personal ritual.</p>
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
          <Link href="/#collection">First Essentials</Link>
          <Link href="/#ritual">Your Daily Ritual</Link>
          <Link href="/#story">Our Philosophy</Link>
          <Link href="/cart">Shopping Bag</Link>
        </nav>
        <div>
          <h2>Customer care</h2>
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
              Enter your delivery address in Pakistan at checkout. Your final bill shows delivery charges
              before you place the order.
            </p>
          </details>
        </div>
      </div>
      <div className="footer-end">
        <span>
          © <CopyrightYear /> The Origin. All rights reserved.
        </span>
        <span>Website developed by Cloudora Tech</span>
        <BackToTop />
      </div>
    </footer>
  );
}
export { CategoryFooter as Footer };

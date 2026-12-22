"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { MarketingImage } from "./MarketingImage";
import { usePathname, useRouter } from "next/navigation";
import { CATEGORIES } from "@/data/categories";
import { home } from "@/data/hero";
import { Logo } from "./Logo";
import { useCart } from "@/context/CartContext";
import "./navigation.css";

const paths = {
  menu: "M2 6h20M2 12h15M2 18h20",
  close: "M5 5l14 14M5 19L19 5",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  bag: "M4.5 7.5h15l1.25 14H3.25l1.25-14ZM8.5 10V6a3.5 3.5 0 0 1 7 0v4",
  down: "M5 9l7 7 7-7",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Bag({ count }: { count?: number }) {
  return (
    <Link
      href="/cart"
      className="bag-link"
      aria-label={count === undefined ? "Shopping bag" : `Shopping bag with ${count} items`}
    >
      <Icon name="bag" />
      <span className="bag-label">Bag</span>
      {count !== undefined && (
        <span className="bag-count" key={count}>
          {count}
        </span>
      )}
    </Link>
  );
}

export function LiveBag() {
  const { totalCount } = useCart();
  return <Bag count={totalCount} />;
}

type Panel = "collections" | "search" | "drawer" | null;

export function Header({
  bag = <LiveBag />,
  photos,
}: {
  bag?: ReactNode;
  photos?: Record<string, ReactNode>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const header = useRef<HTMLElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const isDrawer = panel === "drawer";
  const current = (href: string) => (pathname === href ? "page" : undefined);

  function toggle(next: Panel, button: HTMLButtonElement) {
    opener.current = button;
    setPanel(panel === next ? null : next);
  }

  useEffect(() => {
    const bar = header.current!;
    const update = () => bar.toggleAttribute("data-scrolled", window.scrollY > 32);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    if (!panel) return;
    if (panel === "search") search.current?.focus();
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setPanel(null);
      opener.current?.focus({ preventScroll: true });
    }
    function dismiss(event: Event) {
      if (!isDrawer && !header.current?.contains(event.target as Node)) setPanel(null);
    }
    const desktop = matchMedia("(min-width: 768px)");
    const reset = () => setPanel(null);
    desktop.addEventListener("change", reset);
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      desktop.removeEventListener("change", reset);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [panel, isDrawer]);

  useEffect(() => {
    if (!isDrawer) return;
    const sheet = drawer.current!;
    const button = opener.current;
    const siblings = Array.from(sheet.parentElement!.children).filter(
      (node): node is HTMLElement => node instanceof HTMLElement && node !== sheet && !node.inert,
    );
    siblings.forEach((node) => {
      node.inert = true;
    });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheet.querySelector("button")?.focus();
    return () => {
      siblings.forEach((node) => {
        node.inert = false;
      });
      document.body.style.overflow = overflow;
      button?.focus({ preventScroll: true });
    };
  }, [isDrawer]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("search") ?? "").trim();
    setPanel(null);
    router.push(query ? "/products?search=" + encodeURIComponent(query) : "/products");
  }

  const searchForm = (
    <form role="search" onSubmit={submit} className="store-search" action="/products">
      <input
        ref={search}
        type="search"
        name="search"
        placeholder="Search the collection"
        aria-label={isDrawer ? "Search within mobile menu" : "Search collection input"}
      />
      <button aria-label="Submit search">
        <Icon name="search" />
      </button>
    </form>
  );
  const primary = (
    <>
      <Link href="/" aria-current={current("/")}>
        Home
      </Link>
      <Link href="/products" aria-current={current("/products")}>
        Shop All
      </Link>
    </>
  );
  const categories = CATEGORIES.map(({ slug, name }) => (
    <Link href={"/" + slug} key={slug} aria-current={current("/" + slug)}>
      {photos?.[slug] ?? <MarketingImage src={home.categories[slug]} width={56} height={70} alt="" />}
      <span>{name}</span>
    </Link>
  ));

  return (
    <>
      <header
        className="store-header"
        ref={header}
        onClick={(e) => {
          if ((e.target as Element).closest("a")) setPanel(null);
        }}
      >
        <div className="store-bar">
          <button
            className="drawer-toggle"
            aria-label="Open navigation menu"
            aria-expanded={isDrawer}
            onClick={(e) => toggle("drawer", e.currentTarget)}
          >
            <Icon name="menu" />
          </button>
          <nav
            aria-label="Primary navigation"
            onBlur={(e) => {
              if (panel === "collections" && !e.currentTarget.contains(e.relatedTarget)) setPanel(null);
            }}
          >
            {primary}
            <button
              aria-expanded={panel === "collections"}
              aria-controls={panel === "collections" ? "collection-menu" : undefined}
              data-active={CATEGORIES.some((c) => pathname === "/" + c.slug)}
              onClick={(e) => toggle("collections", e.currentTarget)}
            >
              Collections <Icon name="down" />
            </button>
            {panel === "collections" && <div id="collection-menu">{categories}</div>}
          </nav>
          <Logo size="lg" orientation="horizontal" showTagline={false} />
          <div className="store-actions">
            <button
              aria-label={panel === "search" ? "Close search bar" : "Open search bar"}
              aria-expanded={panel === "search"}
              onClick={(e) => toggle("search", e.currentTarget)}
            >
              <Icon name={panel === "search" ? "close" : "search"} />
            </button>
            {panel === "search" && <div className="search-panel">{searchForm}</div>}
            {bag}
          </div>
        </div>
      </header>
      {isDrawer && (
        <div
          className="store-overlay"
          ref={drawer}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget || (e.target as Element).closest("a")) setPanel(null);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Tab") return;
            const controls = e.currentTarget.querySelectorAll<HTMLElement>("a,button,input");
            const first = controls[0],
              last = controls[controls.length - 1];
            if (e.target === (e.shiftKey ? first : last)) {
              e.preventDefault();
              (e.shiftKey ? last : first).focus();
            }
          }}
        >
          <div className="store-drawer">
            <div className="drawer-top">
              <Logo orientation="horizontal" showTagline={false} />
              <button aria-label="Close navigation menu" onClick={() => setPanel(null)}>
                <Icon name="close" />
              </button>
            </div>
            {searchForm}
            <nav aria-label="Mobile Primary Categories">
              {primary}
              <p>Collections</p>
              {categories}
            </nav>
            {bag}
          </div>
        </div>
      )}
    </>
  );
}

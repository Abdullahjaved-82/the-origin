"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NAV_ITEMS } from "@/data/products";
import { Logo } from "@/components/Logo";
import { useCart } from "@/context/CartContext";

/* ─────────────────────────────────────────────────
 * NavLink — editorial animated-underline nav link
 * ───────────────────────────────────────────────── */
function NavLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-current={usePathname() === href ? "page" : undefined}
      className="nav-link-underline text-[11px] lg:text-[12.5px] tracking-[0.24em] font-medium text-text-secondary hover:text-brand-primary transition-colors duration-300 uppercase font-sans pb-0.5"
    >
      {label}
    </Link>
  );
}

/* ─────────────────────────────────────────────────
 * Header — premium sticky navbar with scroll-aware
 * hide/reveal and refined interactions
 * ───────────────────────────────────────────────── */
export function Header() {
  const pathname = usePathname();
  const drawer = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const { totalCount, isLoaded } = useCart();

  // Scroll-direction state for hide/reveal
  const [headerVisible, setHeaderVisible] = useState(true);
  const [isScrolledPastTop, setIsScrolledPastTop] = useState(false);

  // Overlay / dropdown states
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);

  // Cart badge animation key — increments to re-trigger pop
  const [badgeKey, setBadgeKey] = useState(0);
  const prevCountRef = useRef(totalCount);

  // Refs for performance and focus management
  const lastScrollYRef = useRef(0);
  const tickingRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  // Animate cart badge when count changes
  useEffect(() => {
    if (isLoaded && totalCount !== prevCountRef.current) {
      setBadgeKey((k) => k + 1);
      prevCountRef.current = totalCount;
    }
  }, [totalCount, isLoaded]);

  // Focus search input when search bar opens
  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  // Lock body scroll when mobile menu drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      const dialog = drawer.current!;
      const button = trigger.current;
      const desktop = window.matchMedia("(min-width: 48rem)");
      const closeOnDesktop = () => { if (desktop.matches) setMobileMenuOpen(false); };
      desktop.addEventListener("change", closeOnDesktop);
      const background = Array.from(dialog.parentElement!.children).filter(
        (node): node is HTMLElement => node instanceof HTMLElement && node !== dialog && !node.inert
      );
      background.forEach(node => { node.inert = true; });
      dialog.querySelector("button")?.focus();
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        desktop.removeEventListener("change", closeOnDesktop);
        background.forEach(node => { node.inert = false; });
        button?.focus({ preventScroll: true });
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [mobileMenuOpen]);

  // Handle Escape key and outside clicks to close overlays
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (mobileMenuOpen) setMobileMenuOpen(false);
        if (searchOpen) setSearchOpen(false);
        if (accountOpen) setAccountOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        accountOpen &&
        accountRef.current &&
        !accountRef.current.contains(e.target as Node)
      ) {
        setAccountOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [mobileMenuOpen, searchOpen, accountOpen]);

  // Scroll listener: hide on scroll down, reveal on scroll up.
  // Never hide when an overlay is active.
  useEffect(() => {
    const SCROLL_THRESHOLD = 8;

    const handleScroll = () => {
      if (tickingRef.current) return;

      tickingRef.current = true;
      requestAnimationFrame(() => {
        const currentY = window.scrollY;
        const delta = currentY - lastScrollYRef.current;

        setIsScrolledPastTop(currentY > 15);

        // Skip hide/reveal when any overlay is open
        const overlayActive = mobileMenuOpen || searchOpen || accountOpen;

        if (!overlayActive) {
          if (delta > SCROLL_THRESHOLD && currentY > 120) {
            // Scrolling down past initial area → hide
            setHeaderVisible(false);
          } else if (delta < -SCROLL_THRESHOLD || currentY <= 60) {
            // Scrolling up or near top → reveal
            setHeaderVisible(true);
          }
        }

        lastScrollYRef.current = currentY;
        tickingRef.current = false;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [mobileMenuOpen, searchOpen, accountOpen]);

  // Search submission handler
  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = searchQuery.trim();
      if (trimmed) {
        router.push(`/products?search=${encodeURIComponent(trimmed)}`);
        setSearchOpen(false);
        setMobileMenuOpen(false);
      } else {
        router.push("/products");
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    },
    [searchQuery, router]
  );

  // Determine header slide class
  const slideClass = headerVisible ? "header-visible" : "header-hidden";

  return (
    <>
      {/* 1. Top Announcement Bar: Scrolls away naturally with page flow */}
      <div className="w-full bg-brand-accent text-canvas text-center py-2.5 px-3 sm:px-4 z-40 relative">
        <p className="text-[10px] sm:text-[11px] tracking-[0.3em] font-medium uppercase text-white truncate font-sans">
          Your Skin. Your Origin.
        </p>
      </div>

      {/* 2. Main Navigation Bar: solid canvas background, sticky with scroll-aware hide/reveal */}
      <header
        className={`w-full sticky top-0 z-50 bg-canvas/[0.97] backdrop-blur-md border-b will-change-transform ${slideClass} ${
          isScrolledPastTop
            ? "shadow-[0_1px_16px_rgba(42,45,37,0.07)] border-border-subtle/80"
            : "border-border-subtle/40"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          <div className="flex items-center justify-between h-[68px] sm:h-[76px]">
            {/* Left: Brand Logo */}
            <div className="flex-shrink-0 flex items-center py-1">
              <div className="sm:hidden">
                <Logo size="sm" />
              </div>
              <div className="hidden sm:block">
                <Logo size="md" />
              </div>
            </div>

            {/* Center: Desktop Navigation — editorial style with animated underlines */}
            <nav
              className="hidden md:flex items-center gap-4 lg:gap-9"
              aria-label="Primary navigation"
            >
              <NavLink href="/products" label="Catalogue" />
              {NAV_ITEMS.map((item) => (
                <NavLink key={item.label} href={item.href} label={item.label} />
              ))}
            </nav>

            {/* Right: Actions (Search, Account, Cart, Mobile Menu) */}
            <div className="flex items-center gap-0.5 sm:gap-1 text-brand-primary">
              {/* Search Toggle Button */}
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(!searchOpen);
                  if (accountOpen) setAccountOpen(false);
                }}
                className={`icon-btn-hover w-10 h-10 rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  searchOpen
                    ? "bg-brand-primary text-canvas"
                    : "text-text-secondary hover:text-brand-primary hover:bg-canvas-subtle/70"
                }`}
                aria-label={searchOpen ? "Close search bar" : "Open search bar"}
                aria-expanded={searchOpen}
              >
                <svg
                  className="w-[18px] h-[18px]"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </button>

              {/* Account Popover Toggle */}
              <div className="relative" ref={accountRef}>
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(!accountOpen);
                    if (searchOpen) setSearchOpen(false);
                  }}
                  className={`icon-btn-hover w-10 h-10 rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                    accountOpen
                      ? "bg-brand-primary text-canvas"
                      : "text-text-secondary hover:text-brand-primary hover:bg-canvas-subtle/70"
                  }`}
                  aria-label="User Account"
                  aria-expanded={accountOpen}
                >
                  <svg
                    className="w-[18px] h-[18px]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                    />
                  </svg>
                </button>

                {/* Account Popover Dialog */}
                {accountOpen && (
                  <div
                    className="absolute right-0 top-full mt-3 w-72 bg-surface border border-border-subtle/80 shadow-xl p-5 space-y-3 z-50 animate-fadeIn"
                    role="dialog"
                    aria-label="Account details"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-serif text-base text-brand-primary font-normal">
                          The Origin Rituals
                        </h4>
                        <p className="text-[11px] text-text-muted font-sans">
                          Account &amp; Order Tracking
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAccountOpen(false)}
                        className="text-text-muted hover:text-brand-primary text-xs p-1"
                        aria-label="Close account menu"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="w-8 h-[1px] bg-border" />

                    <p className="text-xs text-text-secondary leading-relaxed font-sans">
                      Client profiles and private order history will be accessible upon our public launch.
                    </p>

                    <div className="pt-2 flex flex-col gap-2 border-t border-border-subtle/80">
                      <Link
                        href="/products"
                        onClick={() => setAccountOpen(false)}
                        className="text-[11px] uppercase tracking-wider text-brand-primary font-medium hover:text-brand-accent transition-colors"
                      >
                        Browse All Essentials →
                      </Link>
                      <Link
                        href="/cart"
                        onClick={() => setAccountOpen(false)}
                        className="text-[11px] uppercase tracking-wider text-text-muted hover:text-brand-primary transition-colors"
                      >
                        View Shopping Bag ({isLoaded ? totalCount : 0})
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Shopping Bag Button with Live Item Count + Badge Pop Animation */}
              <Link
                href="/cart"
                className="icon-btn-hover relative w-10 h-10 rounded-full flex items-center justify-center text-text-secondary hover:text-brand-primary hover:bg-canvas-subtle/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                aria-label={`Shopping bag with ${isLoaded ? totalCount : 0} items`}
              >
                <svg
                  className="w-[18px] h-[18px]"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25c-.67 0-1.19-.578-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.12 1.007z"
                  />
                </svg>
                <span
                  key={badgeKey}
                  className={`absolute top-1 right-1 bg-brand-accent text-canvas text-[8.5px] w-[17px] h-[17px] rounded-full flex items-center justify-center font-sans font-semibold ${
                    badgeKey > 0 ? "animate-badge-pop" : ""
                  }`}
                >
                  {isLoaded ? totalCount : 0}
                </span>
              </Link>

              {/* Mobile Menu Toggle Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="icon-btn-hover md:hidden w-10 h-10 rounded-full flex items-center justify-center text-text-secondary hover:text-brand-primary hover:bg-canvas-subtle/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                ref={trigger}
                aria-label="Open navigation menu"
                aria-expanded={mobileMenuOpen}
              >
                <svg
                  className="w-[22px] h-[22px]"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  {mobileMenuOpen ? (
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  ) : (
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3.75 7.5h16.5M3.75 12h12M3.75 16.5h16.5"
                    />
                  )}
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* 3. Expandable In-Header Search Bar with slide animation */}
        {searchOpen && (
          <div className="w-full bg-surface-tint/80 backdrop-blur-sm border-t border-border-subtle/60 px-4 sm:px-6 lg:px-12 py-3.5 animate-search-slide">
            <div className="max-w-7xl mx-auto flex items-center gap-3">
              <form
                onSubmit={handleSearchSubmit}
                className="flex-1 flex items-center gap-2.5 bg-surface border border-border-subtle px-3.5 py-2.5"
              >
                <svg
                  className="w-4 h-4 text-brand-accent flex-shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search essentials (e.g. moisturizer, bb cream)..."
                  className="w-full bg-transparent text-xs sm:text-sm text-brand-primary placeholder:text-text-muted focus:outline-none font-sans"
                  aria-label="Search collection input"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-text-muted hover:text-brand-primary text-xs p-1"
                    aria-label="Clear search text"
                  >
                    ✕
                  </button>
                )}
                <button
                  type="submit"
                  className="bg-brand-primary text-canvas px-3.5 py-1.5 text-[10.5px] tracking-[0.15em] uppercase font-sans font-medium hover:bg-brand-primary-hover transition-colors duration-200"
                >
                  Search
                </button>
              </form>

              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-[11px] uppercase tracking-[0.15em] text-text-muted hover:text-brand-primary px-2 py-1 font-sans transition-colors duration-200"
                aria-label="Close search bar"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </header>

      {/* 4. Accessible Full Mobile Navigation Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          ref={drawer}
          className="fixed inset-0 z-50 md:hidden"
          onKeyDown={(event) => {
            if (event.key !== "Tab") return;
            const controls = event.currentTarget.querySelectorAll<HTMLElement>(
              "a[href], button:enabled, input:enabled"
            );
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (event.target === (event.shiftKey ? first : last)) {
              event.preventDefault();
              (event.shiftKey ? last : first).focus();
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-brand-primary/40 backdrop-blur-sm animate-drawer-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Sheet */}
          <div className="fixed inset-y-0 right-0 w-full max-w-[320px] sm:max-w-sm bg-canvas shadow-2xl flex flex-col justify-between overflow-y-auto border-l border-border-subtle z-10 animate-drawer-slide">
            {/* Top Bar with Brand & Close Button */}
            <div className="p-5 border-b border-border-subtle flex items-center justify-between">
              <Logo size="sm" showTagline={false} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-text-secondary hover:text-brand-primary hover:bg-canvas-subtle transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                aria-label="Close navigation menu"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Main Links & Quick Search */}
            <div className="px-5 py-6 flex-1 space-y-6">
              {/* Quick Search in Drawer */}
              <form onSubmit={handleSearchSubmit} className="relative">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search collection..."
                  className="w-full bg-surface border border-border-subtle text-xs text-brand-primary placeholder:text-text-muted px-3.5 py-3 pr-9 focus:outline-none focus:border-brand-accent transition-colors duration-200 font-sans"
                  aria-label="Search within mobile menu"
                />
                <button
                  type="submit"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-brand-primary p-1 transition-colors"
                  aria-label="Submit search"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </button>
              </form>

              {/* Navigation Links with Safe Touch Targets */}
              <nav
                className="flex flex-col space-y-1"
                aria-label="Mobile Primary Categories"
              >
                <Link
                  href="/"
                  aria-current={pathname === "/" ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs tracking-[0.22em] font-medium text-text-primary hover:text-brand-accent transition-colors py-3 uppercase border-b border-border-subtle/60 flex items-center justify-between"
                >
                  <span>Home</span>
                  <span className="text-text-muted text-xs">→</span>
                </Link>

                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs tracking-[0.22em] font-medium text-text-primary hover:text-brand-accent transition-colors py-3 uppercase border-b border-border-subtle/60 flex items-center justify-between"
                  >
                    <span>{item.label}</span>
                    <span className="text-text-muted text-xs">→</span>
                  </Link>
                ))}

                <Link
                  href="/products"
                  aria-current={pathname === "/products" ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs tracking-[0.22em] font-medium text-text-primary hover:text-brand-accent transition-colors py-3 uppercase border-b border-border-subtle/60 flex items-center justify-between"
                >
                  <span>Complete Catalogue</span>
                  <span className="text-text-muted text-xs">→</span>
                </Link>

                <Link
                  href="/cart"
                  aria-current={pathname === "/cart" ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs tracking-[0.22em] font-medium text-brand-accent hover:text-brand-primary transition-colors py-3 uppercase flex items-center justify-between pt-4"
                >
                  <span>Shopping Bag</span>
                  <span className="bg-brand-primary text-canvas text-[10px] px-2.5 py-0.5 rounded-full font-sans font-medium">
                    {isLoaded ? totalCount : 0}
                  </span>
                </Link>
              </nav>
            </div>

            {/* Drawer Footer Assurance */}
            <div className="p-5 bg-canvas-subtle/50 border-t border-border space-y-2">
              <p className="text-[10px] tracking-[0.22em] uppercase font-sans text-brand-primary font-medium">
                Because You Matter
              </p>
              <p className="text-[11px] text-text-muted font-sans leading-relaxed">
                Mindfully formulated skincare essentials for your everyday ritual.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

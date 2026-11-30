"use client";

/**
 * Back to Top — minimal client affordance for the footer bottom bar.
 *
 * Kept as a tiny isolated client component so the footer itself can remain a
 * Server Component. It explicitly honours the user's reduced-motion preference
 * rather than relying on the global `scroll-behavior: smooth` rule, which
 * browsers do not disable automatically.
 */
export function BackToTop() {
  const handleClick = () => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "instant" : "smooth",
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2 -my-[14px] text-[11px] sm:text-xs tracking-[0.14em] uppercase font-sans text-text-secondary hover:text-brand-primary transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
    >
      <span>Back to Top</span>
      <span aria-hidden="true">↑</span>
    </button>
  );
}

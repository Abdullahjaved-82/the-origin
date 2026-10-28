import Link from "next/link";

export interface LogoProps {
  /** Visual theme for different background contrasts */
  variant?: "default" | "light" | "sage" | "monochrome";
  /** Size scale for the emblem and typography */
  size?: "sm" | "md" | "lg";
  /** Whether to display the bottom tagline "BECAUSE YOU MATTER" */
  showTagline?: boolean;
  /** Whether to display the interlocking T/O monogram */
  showMonogram?: boolean;
  /** Whether to display "THE ORIGIN" text */
  showWordmark?: boolean;
  /** Layout orientation: stacked (header reference) or side-by-side */
  orientation?: "vertical" | "horizontal";
  /** Optional custom CSS classes */
  className?: string;
  /** Optional destination link (defaults to "/") */
  href?: string;
}

/**
 * Reusable brand logo component for The Origin.
 * Inspired by the brand reference featuring an elegant overlapping
 * "T" and "O" monogram, editorial serif wordmark, and "BECAUSE YOU MATTER" tagline.
 */
export function Logo({
  variant = "default",
  size = "md",
  showTagline = true,
  showMonogram = true,
  showWordmark = true,
  orientation = "vertical",
  className = "",
  href = "/",
}: LogoProps) {
  // Color tokens based on variant
  const colors = {
    default: {
      monogram: "text-brand-accent",
      wordmark: "text-brand-primary",
      tagline: "text-text-muted",
    },
    light: {
      monogram: "text-canvas",
      wordmark: "text-white",
      tagline: "text-white/80",
    },
    sage: {
      monogram: "text-brand-accent",
      wordmark: "text-brand-accent",
      tagline: "text-brand-accent/80",
    },
    monochrome: {
      monogram: "text-current",
      wordmark: "text-current",
      tagline: "text-current/75",
    },
  }[variant];

  // Sizing tokens calibrated to fit container heights without overflowing
  const sizes = {
    sm: {
      monogram: "w-6 h-7",
      the: "text-[8px] tracking-[0.24em] leading-tight",
      origin: "text-[12px] tracking-[0.26em] leading-tight",
      tagline: "text-[6px] tracking-[0.24em] leading-tight mt-0.5",
      gap: "gap-0.5",
    },
    md: {
      monogram: "w-8 h-9",
      the: "text-[9.5px] tracking-[0.26em] leading-tight",
      origin: "text-[15px] sm:text-base tracking-[0.28em] leading-tight",
      tagline: "text-[7px] tracking-[0.28em] leading-tight mt-0.5",
      gap: "gap-1",
    },
    lg: {
      monogram: "w-11 h-12",
      the: "text-[11px] tracking-[0.28em] leading-tight",
      origin: "text-lg sm:text-xl tracking-[0.3em] leading-tight",
      tagline: "text-[8px] tracking-[0.3em] leading-tight mt-1",
      gap: "gap-1.5",
    },
  }[size];

  const content = (
    <div
      className={`inline-flex ${
        orientation === "vertical"
          ? "flex-col items-center text-center"
          : "flex-row items-center text-left"
      } ${sizes.gap} group select-none ${className}`}
    >
      {/* 1. Overlapping "T" and "O" Monogram Emblem */}
      {showMonogram && (
        <div
          className={`relative ${sizes.monogram} ${colors.monogram} transition-transform duration-300 group-hover:scale-105 flex-shrink-0`}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 100 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full"
          >
            {/* Calligraphic Oval 'O' */}
            <path
              d="M50 32 C66 32 78 46 78 68 C78 90 66 104 50 104 C34 104 22 90 22 68 C22 46 34 32 50 32 Z M50 39 C39 39 30 51 30 68 C30 85 39 97 50 97 C61 97 70 85 70 68 C70 51 61 39 50 39 Z"
              fill="currentColor"
            />

            {/* Editorial Serif 'T' intersecting with the 'O' */}
            <path
              d="M20 22 L80 22 L80 29 L75.5 27 L53.5 27 L53.5 75 L60 76.5 L60 80 L40 80 L40 76.5 L46.5 75 L46.5 27 L24.5 27 L20 29 Z"
              fill="currentColor"
            />
          </svg>
        </div>
      )}

      {/* 2. Wordmark ("THE ORIGIN") and Tagline */}
      {showWordmark && (
        <div
          className={`flex flex-col ${
            orientation === "vertical" ? "items-center" : "items-start"
          } leading-none`}
        >
          <span
            className={`font-serif uppercase ${sizes.the} ${colors.wordmark}`}
          >
            The
          </span>
          <span
            className={`font-serif uppercase font-normal ${sizes.origin} ${colors.wordmark} -mt-0.5`}
          >
            Origin
          </span>

          {showTagline && (
            <span
              className={`font-sans uppercase font-medium ${sizes.tagline} ${colors.tagline}`}
            >
              Because You Matter
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} aria-label="The Origin - Home">
        {content}
      </Link>
    );
  }

  return content;
}

import Image from "next/image";
import Link from "next/link";
import { HeroContent } from "@/types";
import { HERO_CONTENT } from "@/data/hero";

interface HeroProps {
  content?: HeroContent;
}

export function Hero({ content = HERO_CONTENT }: HeroProps) {
  return (
    <section className="relative w-full bg-canvas overflow-hidden">
      <div className="max-w-[1600px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[460px] sm:min-h-[520px] lg:min-h-[580px]">
          {/* Left Column: Brand Message & Call to Action */}
          <div className="lg:col-span-5 flex flex-col justify-center px-4 sm:px-12 lg:pl-16 lg:pr-8 py-10 sm:py-14 lg:py-16 z-10">
            <div className="max-w-md">
              <span className="block text-[11px] sm:text-[13px] tracking-[0.25em] text-text-secondary uppercase mb-3 sm:mb-4 font-sans font-medium">
                {content.kicker}
              </span>

              <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl text-brand-primary font-normal leading-[1.1] tracking-tight mb-4 sm:mb-5">
                Care that <br className="hidden sm:inline" />
                feels like you.
              </h1>

              <p className="text-text-secondary text-sm sm:text-base font-normal max-w-sm mb-6 sm:mb-8 leading-relaxed font-sans">
                {content.description}
              </p>

              <div>
                <Link
                  href={content.ctaHref}
                  className="inline-flex items-center justify-center min-h-[44px] bg-brand-primary text-canvas hover:bg-brand-primary-hover px-7 py-3 text-xs sm:text-[13px] tracking-[0.22em] font-medium uppercase transition-all duration-200 shadow-sm hover:shadow hover:-translate-y-0.5 active:translate-y-0"
                >
                  {content.ctaText}
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Editorial Lifestyle Product Photography */}
          <div className="lg:col-span-7 relative min-h-[280px] sm:min-h-[420px] lg:min-h-full w-full">
            <div className="relative w-full h-full min-h-[280px] sm:min-h-[420px] lg:min-h-[580px]">
              <Image
                src={content.image.src}
                alt={content.image.alt}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover object-center"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

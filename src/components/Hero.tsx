import { home } from "@/data/hero";
import type { Website } from "@/lib/website";
import { ArtDirection } from "./MarketingImage";

export function Hero({ content }: { content: Website }) {
  const hero = content.hero;
  function destination(url: string) {
    if (url === "#collection" && !content.featured.enabled) return "/products";
    if ((url === "#ritual" && !content.ritual.enabled) || (url === "#story" && !content.story.enabled))
      return "";
    return url;
  }
  return (
    <section className="origin-hero">
      <ArtDirection hero {...hero} fallback={home.hero.desktop} small={home.hero.mobile} />
      <div className="hero-copy">
        {hero.kicker && <p className="folio">{hero.kicker}</p>}
        <h1>
          {hero.title} {hero.emphasis && <em>{hero.emphasis}</em>}
        </h1>
        {hero.description && <p>{hero.description}</p>}
        <div className="hero-actions">
          {destination(hero.primaryUrl) && (
            <a href={destination(hero.primaryUrl)} className="shop-action">
              {hero.primary}
            </a>
          )}
          {destination(hero.secondaryUrl) && (
            <a href={destination(hero.secondaryUrl)} className="ink-link">
              {hero.secondary} <span aria-hidden>↓</span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

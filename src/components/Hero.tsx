import { getImageProps } from "next/image";
import { home } from "@/data/hero";

export function Hero() {
  const hero = home.hero;
  const shared = {
    sizes: "100vw",
    alt: "The Origin skincare essentials in warm morning light",
    loading: "eager" as const,
    fetchPriority: "high" as const,
  };
  const { props } = getImageProps({ ...shared, src: hero.desktop, width: 2560, height: 1097 });
  const mobile = getImageProps({ ...shared, src: hero.mobile, width: 1280, height: 1602 });
  return (
    <section className="origin-hero">
      <picture>
        <source media="(max-width: 699px)" srcSet={mobile.props.srcSet} sizes="100vw" />
        <img {...props} alt={shared.alt} />
      </picture>
      <div className="hero-copy">
        <p className="folio">{hero.kicker}</p>
        <h1>
          {hero.title[0]} <em>{hero.title[1]}</em>
        </h1>
        <p>{hero.description}</p>
        <div className="hero-actions">
          <a href="#collection" className="shop-action">
            {hero.primary}
          </a>
          <a href="#ritual" className="ink-link">
            {hero.secondary} <span aria-hidden>↓</span>
          </a>
        </div>
      </div>
    </section>
  );
}

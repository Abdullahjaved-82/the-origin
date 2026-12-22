import { MarketingImage, ArtDirection } from "../MarketingImage";
import type { Website } from "@/lib/website";
import Link from "next/link";
import { CATEGORIES } from "@/data/categories";
import { home } from "@/data/hero";
import type { Product } from "@/types";
import { ListEvents } from "../StoreAnalytics";

export function CategoryShowcase({
  products,
  copy,
}: {
  products: Product[] | null;
  copy: Website["categories"];
}) {
  if (!copy.enabled) return null;
  return (
    <section className="category-edit home-section">
      <div className="home-wrap">
        <h2 className="home-title">{copy.title}</h2>
        {copy.description && <p className="text-center mb-6">{copy.description}</p>}
        <div className="category-tiles">
          {copy.order
            .map((slug) => CATEGORIES.find((c) => c.slug === slug))
            .map(
              (category) =>
                category && (
                  <Link href={"/" + category.slug} key={category.slug}>
                    <div className="tile-photo">
                      <MarketingImage
                        alt={copy[`${category.slug}Alt`]}
                        fill
                        src={copy[category.slug]}
                        fallback={home.categories[category.slug]}
                        sizes="(max-width: 699px) 45vw, 23vw"
                      />
                    </div>
                    <h3>
                      {category.name}
                      <span aria-hidden>↗</span>
                    </h3>
                    {products && !products.some((p) => p.category === category.slug) && (
                      <span className="coming">Coming soon</span>
                    )}
                  </Link>
                ),
            )}
        </div>
      </div>
    </section>
  );
}

export function DailyRitual({
  products,
  copy,
}: {
  products: Product[] | null;
  copy: Website["ritual"];
}) {
  if (!copy.enabled) return null;
  const steps = (["one", "two"] as const).flatMap((prefix, index) => {
    const product = products?.find((p) => p.id === copy[`${prefix}Product`]);
    return product
      ? [
          {
            product,
            title: copy[`${prefix}Title`],
            copy: copy[`${prefix}Copy`],
            image: copy[`${prefix}Image`],
            alt: copy[`${prefix}Alt`],
            fallback:
              product.slug === home.ritual[index].slug ? home.ritual[index].image : product.image.src,
          },
        ]
      : [];
  });
  return (
    <section id="ritual" className="home-wrap home-section ritual">
      <div>
        <p className="folio">{copy.kicker}</p>
        <h2>
          {copy.title} {copy.emphasis && <em>{copy.emphasis}</em>}
        </h2>
      </div>
      {steps.length === 0 ? (
        <p>{copy.intro}</p>
      ) : (
        <ol data-product-list="ritual">
          <ListEvents list="ritual" products={steps.map(({ product }) => product)} />
          {steps.map(({ title, image, alt, fallback, copy, product }, i) => (
            <li key={i}>
              <Link
                href={"/products/" + product.slug}
                className="ritual-photo"
                aria-label={"View " + product.name}
              >
                <MarketingImage
                  src={image}
                  fallback={fallback}
                  alt={alt}
                  fill
                  sizes="(max-width: 699px) 30vw, (max-width: 940px) 23vw, 215px"
                />
              </Link>
              <div>
                <p className="folio">Step 0{i + 1}</p>
                <h3>{title}</h3>
                <p>{copy}</p>
                <Link href={"/products/" + product.slug} className="ink-link">
                  {product.name} <span aria-hidden>→</span>
                </Link>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function BrandStory({ content: { lifestyle, story } }: { content: Website }) {
  return (
    <>
      {lifestyle.enabled && (
        <section className="lifestyle">
          <ArtDirection {...lifestyle} fallback={home.lifestyle} />
          <div>
            <h2>
              {lifestyle.title} {lifestyle.emphasis && <em>{lifestyle.emphasis}</em>}
            </h2>
            <p>{lifestyle.description}</p>
            {lifestyle.url && (
              <Link href={lifestyle.url} className="ink-link">
                {lifestyle.label} <span aria-hidden>→</span>
              </Link>
            )}
          </div>
        </section>
      )}
      {story.enabled && (
        <section className="story home-wrap home-section" id="story">
          <div>
            <p className="folio">{story.kicker}</p>
            <h2>{story.title}</h2>
            {story.image && (
              <MarketingImage
                src={story.image}
                width={640}
                height={800}
                alt={story.alt}
                className="mt-6"
              />
            )}
            {story.url && (
              <Link href={story.url} className="ink-link mt-6">
                {story.label} →
              </Link>
            )}
          </div>
          <p className="whitespace-pre-line">
            {story.paragraphs}
            {story.philosophy && <em className="block mt-5">{story.philosophy}</em>}
          </p>
        </section>
      )}
    </>
  );
}

export function CustomerReviews({ reviews }: { reviews: typeof home.reviews }) {
  const approved = reviews.filter((r) => r.approved);
  if (!approved.length) return null;
  return (
    <section className="home-wrap home-section text-center">
      <h2>Customer reviews</h2>
      {approved.map((r) => (
        <blockquote key={r.author + r.quote} className="my-6">
          {r.quote}
          <cite className="block">{r.author}</cite>
        </blockquote>
      ))}
    </section>
  );
}

export function ShoppingBenefits() {
  return (
    <section aria-label="Shopping information" className="care-strip">
      <div className="home-wrap">
        {[
          [
            "Guest checkout",
            "Shop without creating an account.",
            "M5 8h14l2 13H3L5 8Zm4 2V6a3 3 0 0 1 6 0v4",
          ],
          [
            "Delivery in Pakistan",
            "Review your delivery charge at checkout.",
            "M2 5h12v12H8m-4 0H2V5m12 4h4l4 5v3h-2m-4 0h-2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
          ],
          [
            "Order tracking",
            "Save the private link on your confirmation page.",
            "M3 7l9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5M12 12v10M7 5l9 5",
          ],
        ].map(([title, copy, path]) => (
          <div key={title}>
            <svg
              aria-hidden="true"
              width="34"
              height="34"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <path d={path} />
            </svg>
            <div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

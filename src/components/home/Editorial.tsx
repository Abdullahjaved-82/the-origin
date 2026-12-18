import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/data/categories";
import { home } from "@/data/hero";
import type { Product } from "@/types";

export function CategoryShowcase({ products }: { products: Product[] | null }) {
  return (
    <section className="category-edit home-section">
      <div className="home-wrap">
        <h2 className="home-title">Shop by Category</h2>
        <div className="category-tiles">
          {CATEGORIES.map(({ slug, name }) => (
            <Link href={"/" + slug} key={slug}>
              <div className="tile-photo">
                <Image alt="" fill src={home.categories[slug]} sizes="(max-width: 699px) 45vw, 23vw" />
              </div>
              <h3>
                {name}
                <span aria-hidden>↗</span>
              </h3>
              {products && !products.some((p) => p.category === slug) && (
                <span className="coming">Coming soon</span>
              )}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

type Step = (typeof home.ritual)[number] & { product: Product };
export function DailyRitual({ steps }: { steps: Step[] }) {
  return (
    <section id="ritual" className="home-wrap home-section ritual">
      <div>
        <p className="folio">A moment for yourself</p>
        <h2>
          Your Daily <em>Ritual</em>
        </h2>
      </div>
      {steps.length === 0 ? (
        <p>{home.ritualIntro}</p>
      ) : (
        <ol>
          {steps.map(({ title, image, copy, product }, i) => (
            <li key={product.id}>
              <Link
                href={"/products/" + product.slug}
                className="ritual-photo"
                aria-label={"View " + product.name}
              >
                <Image
                  src={image}
                  alt=""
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

export function BrandStory() {
  return (
    <>
      <section className="lifestyle">
        <Image
          src={home.lifestyle}
          fill
          sizes="100vw"
          alt="A woman applying skincare in the morning sun"
        />
        <div>
          <h2>
            Because You <em>Matter.</em>
          </h2>
          <p>{home.lifestyleCopy}</p>
          <Link href="/products" className="ink-link">
            Explore the collection <span aria-hidden>→</span>
          </Link>
        </div>
      </section>
      <section className="story home-wrap home-section" id="story">
        <div>
          <p className="folio">The Origin</p>
          <h2>Our philosophy</h2>
        </div>
        <p>{home.story}</p>
      </section>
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

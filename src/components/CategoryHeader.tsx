import { MarketingImage } from "./MarketingImage";
import { getWebsite } from "@/lib/publicWebsite";
import Link from "next/link";
import type { Category } from "@/types";
import { home } from "@/data/hero";

const introductions = {
  skincare: "Simple essentials for mornings and evenings at the mirror.",
  makeup: "A little colour, a little expression, entirely your own.",
  haircare: "Everyday care for your hair, from wash day to the days in between.",
  accessories: "The small tools that bring your daily ritual together.",
};

export function Breadcrumbs({ category, product = false }: { category: Category; product?: boolean }) {
  return (
    <nav className="shop-crumbs" aria-label="Breadcrumbs">
      <Link href="/">Home</Link>
      <span aria-hidden>/</span>
      <Link href="/products">Shop All</Link>
      <span aria-hidden>/</span>
      {product ? (
        <Link href={"/" + category.slug}>{category.name}</Link>
      ) : (
        <span aria-current="page">{category.name}</span>
      )}
    </nav>
  );
}

export async function CategoryHeader({ category, empty }: { category?: Category; empty: boolean }) {
  if (empty && category) {
    const {
      content: { categories },
    } = await getWebsite();
    return (
      <section className="coming-edit">
        <div className="coming-photo">
          <MarketingImage
            fill
            sizes="(max-width: 699px) 90vw, (max-width: 1100px) 46vw, 500px"
            loading="eager"
            src={categories[category.slug]}
            fallback={home.categories[category.slug]}
            alt={categories[`${category.slug}Alt`]}
          />
        </div>
        <div>
          <Breadcrumbs category={category} />
          <p className="shop-eyebrow">Coming soon</p>
          <h1>{category.name}</h1>
          <p>{introductions[category.slug]}</p>
          <Link className="shop-action" href="/products">
            Explore Available Products
          </Link>
        </div>
      </section>
    );
  }
  return (
    <header className="shop-heading">
      {category && <Breadcrumbs category={category} />}
      <h1>{category?.name ?? "Shop All"}</h1>
      <p>
        {empty
          ? "Our collection is currently empty. Please check back soon."
          : category
            ? introductions[category.slug]
            : "Everyday skincare and beauty, chosen for your ritual."}
      </p>
    </header>
  );
}

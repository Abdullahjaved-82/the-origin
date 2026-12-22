import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategoryBySlug, isValidCategorySlug } from "@/data/categories";
import { ShopPage, Collection } from "@/components/shopping/ShopPage";
import { collectionMetadata } from "@/lib/collectionSeo";
import type { ListingQuery } from "@/lib/listing";

type Props = { params: Promise<{ category: string }>; searchParams: Promise<ListingQuery> };

export function generateStaticParams() {
  return CATEGORIES.map(({ slug }) => ({ category: slug }));
}

async function resolveCategory(params: Props["params"]) {
  const { category: slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category || !isValidCategorySlug(slug)) notFound();
  return category;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  return collectionMetadata(searchParams, await resolveCategory(params));
}

async function CategoryContent({ params, searchParams }: Props) {
  return <Collection category={await resolveCategory(params)} searchParams={searchParams} />;
}

export default function CategoryPage(props: Props) {
  return (
    <ShopPage>
      <CategoryContent {...props} />
    </ShopPage>
  );
}

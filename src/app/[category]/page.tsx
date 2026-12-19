import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategoryBySlug, isValidCategorySlug } from "@/data/categories";
import { ShopPage, Collection } from "@/components/shopping/ShopPage";

type Props = { params: Promise<{ category: string }> };

export function generateStaticParams() {
  return CATEGORIES.map(({ slug }) => ({ category: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = getCategoryBySlug((await params).category);
  return category
    ? {
        title: `${category.name} | The Origin Skincare Essentials`,
        description: category.description,
      }
    : { title: "Category Not Found | The Origin" };
}

async function CategoryContent({ params }: Props) {
  const { category: slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category || !isValidCategorySlug(slug)) notFound();
  return <Collection category={category} />;
}

export default function CategoryPage({ params }: Props) {
  return (
    <ShopPage>
      <CategoryContent params={params} />
    </ShopPage>
  );
}

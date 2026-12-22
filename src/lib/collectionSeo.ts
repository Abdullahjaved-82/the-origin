import { cache } from "react";
import { getProducts } from "./products";
import { listingPath, resolveListing, type ListingQuery } from "./listing";
import { pageMetadata } from "./seo";
import type { Category } from "@/types";

const getCollection = cache(async (category?: Category) => {
  const catalogue = await getProducts();
  return category ? catalogue.filter((p) => p.category === category.slug) : catalogue;
});

export async function collectionView(query: Promise<ListingQuery>, category?: Category) {
  const [products, params] = await Promise.all([getCollection(category), query]);
  const listing = resolveListing(products, {
    get(key) {
      const value = params[key];
      return (Array.isArray(value) ? value[0] : value) ?? null;
    },
  });
  return { products, ...listing };
}

export async function collectionMetadata(query: Promise<ListingQuery>, category?: Category) {
  const { products, visible, page, search, status } = await collectionView(query, category);
  const path = category ? "/" + category.slug : "/products";
  const label = category?.name.toLowerCase() ?? "skincare and beauty products";
  const title = category ? `Shop ${category.name} Online in Pakistan` : "Shop All Skincare & Beauty Products";
  const names = visible.slice(0, 2).map((item) => item.name).join(" and ");
  const pageLabel = page > 1 ? " – Page " + page : "";
  return pageMetadata({
    path: listingPath(path, page),
    title: (search ? "Search Results" : title) + pageLabel,
    description: names
      ? `Shop ${label} in Pakistan, including ${names}. Check prices and availability at The Origin.`
      : `Explore The Origin’s ${label} collection in Pakistan. Check back for new arrivals.`,
    noindex: !!search || !!status || !products.length,
    image: visible.find((p) => p.image.src !== "/icon.svg")?.image,
  });
}

import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { CATEGORIES } from "@/data/categories";
import { listingPath, pageSize } from "@/lib/listing";
import { getProducts } from "@/lib/products";
import { getPolicy, getPublicSettings } from "@/lib/publicWebsite";
import { canonical } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [products, policies] = await Promise.all([
    getProducts(),
    getPublicSettings().then(({ policies }) => Promise.all(policies.map(({ slug }) => getPolicy(slug)))),
  ]);
  const urls: MetadataRoute.Sitemap = [{ url: canonical("/") }];
  function addCollection(path: string, size: number) {
    for (let page = 1; page <= Math.ceil(size / pageSize); page++) {
      urls.push({ url: canonical(listingPath(path, page)) });
    }
  }
  addCollection("/products", products.length);
  for (const { slug } of CATEGORIES) {
    addCollection("/" + slug, products.filter((p) => p.category === slug).length);
  }
  for (const { slug } of products) urls.push({ url: canonical("/products/" + slug) });
  for (const policy of policies) {
    if (policy) urls.push({ url: canonical("/policies/" + policy.slug), lastModified: new Date(policy.updatedAt) });
  }
  return urls;
}

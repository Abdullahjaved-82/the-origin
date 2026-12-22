import { normalizeContactPhone } from "@/lib/contactPhone";
import { brand, canonical, imageUrl, productPhotos } from "@/lib/seo";
import { getCategoryBySlug } from "@/data/categories";
import type { Website } from "@/lib/website";
import type { Product, Category } from "@/types";

function JsonLd({ graph }: { graph: Record<string, unknown>[] }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json.replace(/</g, "\\u003c") }} />;
}

const root = canonical("/");
const store = { "@id": root + "#store" };

export function StoreData({ content }: { content: Website }) {
  const { contact, social } = content;
  const phone = normalizeContactPhone(contact.phone);
  const profiles = Object.values(social).filter(Boolean);
  return <JsonLd graph={[
    {
      ...store, "@type": "Organization", name: brand, url: root,
      logo: canonical("/images/logo-crop.png"),
      alternateName: contact.name && contact.name !== brand ? contact.name : undefined,
      email: contact.email || undefined,
      telephone: phone ? "+" + phone : undefined,
      address: contact.address || undefined,
      sameAs: profiles.length ? profiles : undefined,
    },
    { "@type": "WebSite", "@id": root + "#website", url: root, name: brand, publisher: store, inLanguage: "en-PK" },
  ]} />;
}

function breadcrumbs(category?: Category, product?: Product) {
  const links = [["Home", "/"], ["Shop All", "/products"]];
  if (category) links.push([category.name, "/" + category.slug]);
  if (product) links.push([product.name, "/products/" + product.slug]);
  return {
    "@type": "BreadcrumbList",
    itemListElement: links.map(([name, path], index) => ({
      "@type": "ListItem", position: index + 1, name, item: canonical(path),
    })),
  };
}

export function CollectionData({ category, products }: { category?: Category; products: Product[] }) {
  return <JsonLd graph={[
    breadcrumbs(category),
    {
      "@type": "ItemList", name: category?.name ?? "Shop All",
      itemListElement: products.map((item, index) => ({
        "@type": "ListItem", position: index + 1, name: item.name, url: canonical("/products/" + item.slug),
      })),
    },
  ]} />;
}

export function ProductData({ product }: { product: Product }) {
  const url = canonical("/products/" + product.slug);
  const images = productPhotos(product).map(({ src }) => imageUrl(src));
  return <JsonLd graph={[
    breadcrumbs(getCategoryBySlug(product.category), product),
    {
      "@type": "Product", url, name: product.name, description: product.description || undefined,
      image: images.length ? images : undefined,
      brand: { "@type": "Brand", name: brand },
      offers: {
        "@type": "Offer", url, priceCurrency: "PKR", price: product.unitPrice.toFixed(2),
        availability: "https://schema.org/" + (product.status === "available" ? "InStock" : "OutOfStock"),
      },
    },
  ]} />;
}

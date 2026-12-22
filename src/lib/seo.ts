import type { Metadata } from "next";
import { home } from "@/data/hero";
import type { MediaImage, Product } from "@/types";

export const siteUrl = "https://www.theorigincare.com";
export const brand = "The Origin";
export const siteTitle = "Skincare & Beauty Essentials in Pakistan | The Origin";
export const siteDescription =
  "Discover The Origin’s skincare and beauty essentials in Pakistan. Explore the collection, build your daily routine and shop online with cash on delivery.";

export function canonical(path: string) {
  const url = new URL(siteUrl);
  const [pathname, query] = path.split("?");
  url.pathname = pathname;
  const page = new URLSearchParams(query).get("page");
  if (page && /^[1-9]\d*$/.test(page) && page !== "1") url.searchParams.set("page", page);
  return url.href;
}

export function imageUrl(src: string) {
  return src.startsWith("https://res.cloudinary.com/") ? src : canonical(src);
}

export function productPhotos(product: Product) {
  return (product.images.length ? product.images : [product.image]).filter(({ src }) => src !== "/icon.svg");
}

function summary(text: string) {
  const copy = text.trim().replace(/\s+/g, " ");
  return copy.length <= 160 ? copy : copy.slice(0, 157).replace(/\s+\S*$/, "") + "…";
}

type PageDetails = {
  path: string;
  title: string;
  description: string;
  image?: MediaImage;
  noindex?: boolean;
};

export function pageMetadata({ path, title, description, image, noindex }: PageDetails): Metadata {
  const heading = /\bthe origin\b/i.test(title) ? title : title + " | " + brand;
  const url = canonical(path);
  const copy = summary(description);
  const photo = image ?? { src: home.hero.desktop, alt: "The Origin skincare collection" };
  const images = [{ url: imageUrl(photo.src), alt: photo.alt }];
  return {
    title: heading,
    description: copy,
    ...(noindex ? { robots: { index: false, follow: true } } : { alternates: { canonical: url } }),
    openGraph: { type: "website", siteName: brand, locale: "en_PK", url, title: heading, description: copy, images },
    twitter: { card: "summary_large_image", title: heading, description: copy, images },
  };
}

import { Suspense, type ReactNode } from "react";
import { Header as Navigation } from "./Header";
import { CategoryFooter } from "./CategoryFooter";
import { getWebsite } from "@/lib/publicWebsite";

import { CATEGORIES } from "@/data/categories";
import { home } from "@/data/hero";
import type { CategorySlug } from "@/types";
import { MarketingImage } from "./MarketingImage";
import { WhatsAppChat } from "./WhatsAppChat";

async function Notice() {
  const {
    content: { announcement: notice },
  } = await getWebsite();
  return (
    <>
      {notice?.enabled && notice.text && (
        <div className="store-notice wrap-anywhere">
          {notice.url ? (
            <a href={notice.url.startsWith("#") ? "/" + notice.url : notice.url}>
              {notice.text} {notice.label && <u>{notice.label}</u>}
            </a>
          ) : (
            notice.text
          )}
        </div>
      )}
    </>
  );
}
async function CategoryPhoto({ slug }: { slug: CategorySlug }) {
  const {
    content: { categories },
  } = await getWebsite();
  return (
    <MarketingImage
      src={categories[slug]}
      fallback={home.categories[slug]}
      alt=""
      width={56}
      height={70}
    />
  );
}

// Stream optional content independently so a late response cannot remount
// navigation, discard a search query or close an open mobile menu.
export function Header({ bag }: { bag?: ReactNode }) {
  const photos = Object.fromEntries(
    CATEGORIES.map(({ slug }) => [
      slug,
      <Suspense
        key={slug}
        fallback={<MarketingImage src={home.categories[slug]} width={56} height={70} alt="" />}
      >
        <CategoryPhoto slug={slug} />
      </Suspense>,
    ]),
  );
  return (
    <>
      <Suspense fallback={null}>
        <Notice />
      </Suspense>
      <Navigation bag={bag} photos={photos} />
    </>
  );
}
type ChatProduct = { name: string; slug: string };

export async function ProductChat({ product }: { product: ChatProduct }) {
  const { content } = await getWebsite();
  return <WhatsAppChat phone={content.contact.whatsapp} product={product} />;
}

async function Details({ chat }: { chat: boolean }) {
  const { content, policies } = await getWebsite();
  return (
    <>
      <CategoryFooter content={content} policies={policies} />
      {chat && <WhatsAppChat phone={content.contact.whatsapp} />}
    </>
  );
}
export function Footer({ chat = true }: { chat?: boolean }) {
  return (
    <Suspense fallback={null}>
      <Details chat={chat} />
    </Suspense>
  );
}

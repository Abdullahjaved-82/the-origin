import { collectionMetadata } from "@/lib/collectionSeo";
import type { ListingQuery } from "@/lib/listing";
import { ShopPage, Collection } from "@/components/shopping/ShopPage";

type Props = { searchParams: Promise<ListingQuery> };

export function generateMetadata({ searchParams }: Props) {
  return collectionMetadata(searchParams);
}

export default function ProductsPage({ searchParams }: Props) {
  return (
    <ShopPage>
      <Collection searchParams={searchParams} />
    </ShopPage>
  );
}

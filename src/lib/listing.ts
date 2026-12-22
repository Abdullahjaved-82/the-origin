import type { Product } from "@/types";

export type ListingQuery = Record<string, string | string[] | undefined>;
export const pageSize = 12;

// The server's metadata and item list must describe the same slice as the grid.
export function resolveListing(products: Product[], params: Pick<URLSearchParams, "get">) {
  const search = params.get("search")?.trim() ?? "";
  const query = search.toLowerCase();
  const availability = params.get("availability");
  const status = availability === "available" || availability === "unavailable" ? availability : "";
  const order = params.get("sort");
  const sort = order === "name-asc" || order === "price-asc" || order === "price-desc" ? order : "featured";
  const filtered = products.filter(
    (p) =>
      (!status || status === p.status) &&
      (!query || [p.name, p.category, p.description].some((value) => value?.toLowerCase().includes(query))),
  );
  filtered.sort((a, b) => {
    switch (sort) {
      case "name-asc":
        return a.name.localeCompare(b.name, "en-PK");
      case "price-asc":
        return a.unitPrice - b.unitPrice;
      case "price-desc":
        return b.unitPrice - a.unitPrice;
      default:
        return Number(!!b.isLaunchProduct) - Number(!!a.isLaunchProduct);
    }
  });
  const pages = Math.ceil(filtered.length / pageSize);
  const page = Math.max(1, Math.min(pages, Math.trunc(Number(params.get("page"))) || 1));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  return { search, status, sort, filtered, pages, page, visible };
}

export function listingPath(path: string, page: number) {
  return page > 1 ? path + "?page=" + page : path;
}

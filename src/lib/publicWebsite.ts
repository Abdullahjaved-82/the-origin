import "server-only";
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import {
  policyTitles,
  resolveSections,
  type Policy,
  type PolicyLink,
  type FieldValues,
} from "./website";

async function read<T>(path: string): Promise<T | null> {
  try {
    const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
    if (!api) return null;
    const res = await fetch(api + "/api/website" + path, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return (await res.json())?.data ?? null;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}
export const getWebsite = cache(async () => {
  const data = await read<{ sections: Record<string, FieldValues>; policies: PolicyLink[] }>("");
  const sections = data?.sections ?? { announcement: { enabled: false } };
  return { sections, content: resolveSections(sections), policies: data?.policies ?? [] };
});
export const getPolicy = cache(async (slug: string) =>
  Object.hasOwn(policyTitles, slug) ? read<Policy>("/policies/" + slug) : null,
);

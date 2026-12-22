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
  const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!api) throw new Error("Missing NEXT_PUBLIC_API_URL");
  const res = await fetch(api + "/api/website" + path, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(3000),
  });
  if (res.status === 404 && path) return null;
  if (!res.ok) throw new Error("Website API returned " + res.status);
  const { data } = await res.json();
  if (!data) throw new Error("Missing website data");
  return data;
}

// Optional chrome can fall back during outages. Discovery must fail visibly.
export const getPublicSettings = cache(async () => {
  const data = await read<{ sections: Record<string, FieldValues>; policies: PolicyLink[] }>("");
  if (!Array.isArray(data?.policies)) throw new Error("Missing published policy list");
  return data;
});

export const getWebsite = cache(async () => {
  const data = await getPublicSettings().catch((error) => {
    unstable_rethrow(error);
    return null;
  });
  const sections = data?.sections ?? { announcement: { enabled: false } };
  return { sections, content: resolveSections(sections), policies: data?.policies ?? [] };
});
export const getPolicy = cache(async (slug: string) =>
  Object.hasOwn(policyTitles, slug) ? read<Policy>("/policies/" + slug) : null,
);

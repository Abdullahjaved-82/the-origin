"use server";
import { mutate } from "../../api";
import { defaultSections, policyTitles, type FieldValues } from "@/lib/website";
export async function saveWebsite(name: string, revision: string, value: FieldValues) {
  if (
    typeof name !== "string" ||
    (!Object.hasOwn(defaultSections(), name) && !Object.hasOwn(policyTitles, name))
  )
    throw Error("Unknown section");
  return mutate<{ data: { revision: string; updatedAt?: string; value: FieldValues } }>(
    "/api/admin/website/" + name,
    "PATCH",
    { revision, value },
  );
}

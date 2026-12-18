"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mutate } from "../api";

export type Result = { message: string; fields?: Record<string, string>; success?: boolean } | null;

export async function saveDelivery(_state: Result, form: FormData): Promise<Result> {
  const freeShipping = form.get("freeShipping") === "on";
  const result = await mutate("/api/admin/settings/delivery", "PATCH", {
    standard: form.get("standard"),
    minimum: form.get("minimum") || null,
    cod: form.get("cod") === "on",
    freeShipping,
  });
  if (!result.ok) {
    if ([401, 403].includes(result.status)) redirect("/admin/login");
    return { message: result.message, fields: result.fields };
  }
  revalidatePath("/admin/settings/delivery");
  revalidatePath("/checkout");
  return { message: "Delivery settings saved.", success: true };
}

export async function updateOrder(_state: Result, form: FormData): Promise<Result> {
  const id = String(form.get("id"));
  if (!/^[a-f0-9-]{36}$/i.test(id)) return { message: "Invalid order." };
  const status = form.get("status");
  const result = await mutate("/api/admin/orders/" + id, "PATCH", {
    status,
    received: form.get("received") === "on",
  });
  if (!result.ok) {
    if ([401, 403].includes(result.status)) redirect("/admin/login");
    return { message: result.message };
  }
  revalidatePath("/admin/orders");
  revalidatePath("/admin/orders/" + id);
  if (status === "cancelled" || status === "returned") {
    revalidatePath("/", "layout");
  }
  return { message: "Order updated.", success: true };
}

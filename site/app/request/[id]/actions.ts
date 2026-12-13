"use server";

import { redirect } from "next/navigation";
import { submitRequest } from "@/lib/requests";
import { mutate } from "@/lib/store";

export async function submitForm(id: string, formData: FormData) {
  const raw: Record<string, unknown> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") raw[k] = v;
  await mutate((s) => submitRequest(s, id, raw));
  redirect(`/request/${id}?sent=1`);
}

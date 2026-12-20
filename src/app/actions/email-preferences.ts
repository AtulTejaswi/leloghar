"use server";

import { redirect } from "next/navigation";
import { applyUnsubscribeToken } from "@/server/unsubscribe";

/** Confirms an unsubscribe link from the page and shows the result. */
export async function confirmUnsubscribeAction(formData: FormData): Promise<void> {
  const token = typeof formData.get("token") === "string" ? String(formData.get("token")) : "";
  const result = await applyUnsubscribeToken(token);
  const safeToken = encodeURIComponent(token);
  if (!result.ok) redirect(`/unsubscribe/${safeToken}?error=1`);
  redirect(`/unsubscribe/${safeToken}?done=1`);
}

"use server";

import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/admin/require";

/** Plan records for paid features. Checkout uses these rows and Razorpay charges the amount here. */
export async function createPlanAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim().slice(0, 200);
  const pricePaise = Number(formData.get("pricePaise"));
  const billingCycle = formData.get("billingCycle") === "YEARLY" ? "YEARLY" : "MONTHLY";
  const sortOrder = Number(formData.get("sortOrder") ?? 0);

  if (name.length < 2 || !Number.isInteger(pricePaise) || pricePaise < 0) {
    redirect("/admin/plans?err=Write+a+name+and+a+price+in+paise.");
  }

  const exists = await db.plan.findFirst({ where: { name }, select: { id: true } });
  if (exists) redirect("/admin/plans?err=That+plan+already+exists.");

  await db.plan.create({
    data: {
      name,
      description: description || null,
      pricePaise,
      billingCycle,
      feature: "FEATURED_LISTING",
      sortOrder: Number.isInteger(sortOrder) ? sortOrder : 0,
      isActive: true,
    },
  });

  redirect("/admin/plans?ok=1");
}

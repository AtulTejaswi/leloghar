import { db } from "@/server/db";
import { auth } from "@/server/admin";

export async function createPlan(data: {
  name: string;
  pricePaise: number;
  billingCycle: "MONTHLY" | "YEARLY";
  sortOrder: number;
  isActive: boolean;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  if (session.user.role !== "ADMIN") {
    return { success: false, error: "Admin only" };
  }

  // Check if plan name already exists
  const existingPlan = await db.plan.findFirst({
    where: { name: data.name },
  });

  if (existingPlan) {
    return { success: false, error: "Plan name already exists" };
  }

  const plan = await db.plan.create({
    data: {
      name: data.name,
      pricePaise: data.pricePaise,
      billingCycle: data.billingCycle,
      sortOrder: data.sortOrder,
      isActive: data.isActive,
    },
  });

  return { success: true, plan };
}
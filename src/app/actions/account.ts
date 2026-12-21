"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { clearSession, getCurrentUser } from "@/server/auth/session";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { recordAudit } from "@/server/admin/audit";

export type CloseAccountState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "127.0.0.1";
}

/** Close the signed-in account after checking the password. AUTH-06. */
export async function closeAccountAction(
  _prev: CloseAccountState,
  formData: FormData,
): Promise<CloseAccountState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const limit = await consumeRateLimit(`close-account:${user.id}`, 3, 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "Too many attempts. Wait a few minutes and try again." };
  }

  const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  const confirmed = formData.get("confirm") === "on";
  const fieldErrors: Record<string, string> = {};
  if (!password) fieldErrors.password = "Enter your password.";
  if (!confirmed) fieldErrors.confirm = "Tick the box to confirm.";
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  if (user.role === "ADMIN") {
    const otherAdmins = await db.user.count({
      where: { role: "ADMIN", status: "ACTIVE", id: { not: user.id } },
    });
    if (otherAdmins === 0) {
      return { error: "Create another admin before closing this admin account." };
    }
  }

  const record = await db.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true, status: true },
  });
  if (!record || record.status !== "ACTIVE") {
    return { error: "This account cannot be closed here." };
  }
  const passwordOk = await verifyPassword(password, record.passwordHash);
  if (!passwordOk) return { error: "Password is not correct." };

  const now = new Date();
  const lockedHash = await hashPassword(randomBytes(32).toString("hex"));
  const ip = await clientIp();

  await db.$transaction(async (tx) => {
    // Close every listing record so nothing stays public. History keeps each move.
    const openListings = await tx.listing.findMany({
      where: { ownerId: user.id, status: { not: "CLOSED" } },
      select: { id: true, status: true },
    });
    for (const listing of openListings) {
      await tx.listing.update({
        where: { id: listing.id },
        data: {
          status: "CLOSED",
          expiresAt: null,
          featured: false,
          featuredUntil: null,
          featuredPaymentId: null,
        },
      });
      await tx.listingStatusHistory.create({
        data: {
          listingId: listing.id,
          fromStatus: listing.status,
          toStatus: "CLOSED",
          actorId: user.id,
          actorRole: user.role,
          reason: "Account closed by the owner.",
        },
      });
    }

    await tx.favorites.deleteMany({ where: { userId: user.id } });
    await tx.savedSearch.deleteMany({ where: { userId: user.id } });
    await tx.agentApplication.deleteMany({ where: { userId: user.id } });
    await tx.otpCode.deleteMany({ where: { userId: user.id } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await tx.adminCredential.deleteMany({ where: { userId: user.id } });
    await tx.emailOutbox.deleteMany({ where: { userId: user.id } });

    await tx.user.update({
      where: { id: user.id },
      data: {
        status: "CLOSED",
        closedAt: now,
        name: "Closed account",
        email: null,
        phone: null,
        agencyName: null,
        reraNumber: null,
        passwordHash: lockedHash,
        notifyEmail: false,
        notifySms: false,
        notifySavedSearches: false,
        notifyExpiryReminders: false,
        emailVerifiedAt: null,
        phoneVerifiedAt: null,
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });
  });

  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "ACCOUNT_CLOSED",
    entityType: "USER",
    entityId: user.id,
    summary: "Closed own account.",
    ip,
  });

  await clearSession();
  redirect("/?closed=1");
}

import { db } from "@/server/db";

export type PosterTrust = {
  memberSince: Date;
  activeListings: number;
  totalEnquiries: number;
  respondedEnquiries: number;
  /** 0–1, or null when the poster has not received an enquiry yet. */
  responseRate: number | null;
  /** Median hours between an enquiry and the first status change, or null. */
  medianResponseHours: number | null;
  phoneVerified: boolean;
};

/**
 * Trust facts for a poster, from real records only. No score, no invented
 * percentages, and no sample when there are zero enquiries.
 */
export async function getPosterTrust(userId: string): Promise<PosterTrust | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, createdAt: true, phoneVerifiedAt: true },
  });
  if (!user) return null;

  const [activeListings, enquiries] = await Promise.all([
    db.listing.count({ where: { ownerId: userId, status: "PUBLISHED" } }),
    db.enquiry.findMany({
      where: { providerId: userId },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { status: true, createdAt: true, respondedAt: true, updatedAt: true },
    }),
  ]);

  const responseHours: number[] = [];
  let responded = 0;
  for (const enquiry of enquiries) {
    // Older rows predate respondedAt; their last update is the best available mark.
    const respondedAt =
      enquiry.respondedAt ?? (enquiry.status !== "NEW" ? enquiry.updatedAt : null);
    if (!respondedAt) continue;
    responded += 1;
    responseHours.push(Math.max(0, respondedAt.getTime() - enquiry.createdAt.getTime()) / 3_600_000);
  }

  responseHours.sort((a, b) => a - b);
  let medianResponseHours: number | null = null;
  if (responseHours.length > 0) {
    const mid = Math.floor(responseHours.length / 2);
    medianResponseHours =
      responseHours.length % 2 === 1
        ? responseHours[mid]!
        : (responseHours[mid - 1]! + responseHours[mid]!) / 2;
  }

  return {
    memberSince: user.createdAt,
    activeListings,
    totalEnquiries: enquiries.length,
    respondedEnquiries: responded,
    responseRate: enquiries.length > 0 ? responded / enquiries.length : null,
    medianResponseHours,
    phoneVerified: Boolean(user.phoneVerifiedAt),
  };
}

export function formatMedianResponse(hours: number | null): string | null {
  if (hours === null) return null;
  if (hours < 1) {
    const minutes = Math.max(1, Math.round(hours * 60));
    return `${minutes} min`;
  }
  if (hours < 48) return `${Math.round(hours)} hr`;
  return `${Math.round(hours / 24)} days`;
}

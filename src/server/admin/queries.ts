import type { ListingStatus, Prisma } from "@prisma/client";
import { db } from "@/server/db";

/** Reads for the admin area. Every one of these is only called after requireAdmin(). */

export const ADMIN_PAGE_SIZE = 20;

export const adminListingInclude = {
  photos: { orderBy: { sortOrder: "asc" } },
  amenities: { include: { amenity: true } },
  propertyType: true,
  city: true,
  locality: true,
  owner: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      status: true,
      agencyName: true,
      createdAt: true,
    },
  },
} as const;

export async function adminCounts() {
  const [pending, openReports, agentApplications, verificationRequests, suspendedListings, suspendedUsers] =
    await Promise.all([
      db.listing.count({ where: { status: "PENDING_REVIEW" } }),
      db.report.count({ where: { status: { in: ["OPEN", "IN_REVIEW"] } } }),
      db.agentApplication.count({ where: { status: "PENDING" } }),
      db.verificationRequest.count({ where: { status: "REQUESTED" } }),
      db.listing.count({ where: { status: "SUSPENDED" } }),
      db.user.count({ where: { status: "SUSPENDED" } }),
    ]);
  return { pending, openReports, agentApplications, verificationRequests, suspendedListings, suspendedUsers };
}

/** Oldest first, so nobody's listing waits behind a newer one (SRS 8: review in 24 hours). */
export async function listingQueue(status: ListingStatus, page: number) {
  const where = { status } satisfies Prisma.ListingWhereInput;
  const [rows, total] = await Promise.all([
    db.listing.findMany({
      where,
      orderBy: { updatedAt: "asc" },
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: {
        id: true,
        title: true,
        status: true,
        price: true,
        pricePeriod: true,
        areaValue: true,
        areaUnit: true,
        bedrooms: true,
        createdAt: true,
        updatedAt: true,
        photos: { where: { kind: "PHOTO" }, orderBy: { sortOrder: "asc" }, take: 1, select: { storageKey: true } },
        locality: { select: { name: true } },
        propertyType: { select: { name: true } },
        owner: { select: { name: true, email: true, role: true } },
      },
    }),
    db.listing.count({ where }),
  ]);
  return { rows, total, pageSize: ADMIN_PAGE_SIZE };
}

export function getAdminListing(id: string) {
  return db.listing.findUnique({
    where: { id },
    include: {
      ...adminListingInclude,
      statusHistory: {
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { name: true, email: true } } },
      },
      reports: {
        orderBy: { createdAt: "desc" },
        include: { reporter: { select: { name: true, email: true } } },
      },
      verifications: {
        orderBy: { createdAt: "desc" },
        include: { verifiedBy: { select: { name: true, email: true } } },
      },
      verificationRequests: {
        orderBy: { createdAt: "desc" },
        include: { requestedBy: { select: { name: true, email: true, phone: true } } },
      },
    },
  });
}

/** Visit requests waiting for an admin, oldest preferred date first. */
export function verificationRequestQueue() {
  return db.verificationRequest.findMany({
    where: { status: "REQUESTED" },
    orderBy: [{ preferredDate: "asc" }, { createdAt: "asc" }],
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          status: true,
          publishedAt: true,
          locality: { select: { name: true } },
        },
      },
      requestedBy: { select: { id: true, name: true, email: true, phone: true } },
    },
  });
}

/** Recently recorded physical verifications whose badge is still active. */
export function activePhysicalVerifications(now = new Date()) {
  return db.listingVerification.findMany({
    where: { level: "PHYSICALLY", expiresAt: { gt: now } },
    orderBy: { verifiedAt: "desc" },
    take: 25,
    select: {
      id: true,
      listingId: true,
      verifiedAt: true,
      expiresAt: true,
      listing: { select: { id: true, title: true, status: true } },
      verifiedBy: { select: { name: true, email: true } },
    },
  });
}

export async function reportQueue(status?: "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED", page = 1) {
  const where = status ? { status } : {};
  const [rows, total] = await Promise.all([
    db.report.findMany({
      where,
      orderBy: { createdAt: "asc" },
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      include: {
        listing: { select: { id: true, title: true, status: true, ownerId: true } },
        reporter: { select: { name: true, email: true } },
        reviewedBy: { select: { name: true } },
      },
    }),
    db.report.count({ where }),
  ]);
  return { rows, total, pageSize: ADMIN_PAGE_SIZE };
}

export function getReport(id: string) {
  return db.report.findUnique({
    where: { id },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          status: true,
          price: true,
          owner: { select: { id: true, name: true, email: true } },
        },
      },
      reporter: { select: { id: true, name: true, email: true } },
      reviewedBy: { select: { name: true } },
    },
  });
}

export type AuditFilters = { action?: string; actorEmail?: string; before?: string };

/** Newest first. "before" is the id of the last row you saw, so pages cannot drift. */
export async function auditPage(filters: AuditFilters, take = 50) {
  const where: Prisma.AuditEventWhereInput = {};
  if (filters.action) where.action = { contains: filters.action, mode: "insensitive" };
  if (filters.actorEmail) where.actorEmail = { contains: filters.actorEmail, mode: "insensitive" };

  const rows = await db.auditEvent.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(filters.before ? { cursor: { id: filters.before }, skip: 1 } : {}),
  });

  return { rows: rows.slice(0, take), hasMore: rows.length > take };
}

export async function getAuditEvent(id: string) {
  return db.auditEvent.findUnique({
    where: { id },
    include: { actor: { select: { name: true, email: true, role: true } } },
  });
}

export function getTaxonomyData() {
  return db.city.findMany({
    orderBy: { name: "asc" },
    include: {
      localities: { orderBy: { name: "asc" } },
    },
  });
}

export function listAmenities() {
  return db.amenity.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }] });
}

export function listPropertyTypes() {
  return db.propertyType.findMany({ orderBy: { sortOrder: "asc" } });
}

export async function agentQueue(status: "PENDING" | "APPROVED" | "REJECTED" = "PENDING") {
  return db.agentApplication.findMany({
    where: { status },
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true } },
    },
  });
}

export async function findUsers(query: string) {
  if (!query.trim()) return [];
  return db.user.findMany({
    where: {
      OR: [
        { email: { contains: query, mode: "insensitive" } },
        { phone: { contains: query } },
        { name: { contains: query, mode: "insensitive" } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, name: true, email: true, phone: true, role: true, status: true, createdAt: true },
  });
}

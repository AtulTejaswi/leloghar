import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { recordAudit } from "@/server/admin/audit";
import { logRequest } from "@/lib/monitoring";

/** Download all account data as JSON. Secrets such as password and session hashes are left out. */
export async function GET() {
  const user = await requireUserOrNull();
  if (!user) {
    await logRequest("GET", "/api/account/export", 401);
    return NextResponse.json({ success: false, error: "Log in first." }, { status: 401 });
  }

  const limit = await consumeRateLimit(`data-export:${user.id}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    await logRequest("GET", "/api/account/export", 429);
    return NextResponse.json(
      { success: false, error: "Too many exports. Try again later." },
      { status: 429 },
    );
  }

  const [
    account,
    listings,
    favourites,
    savedSearches,
    enquiriesSent,
    enquiriesReceived,
    payments,
    invoices,
    reports,
    agentApplication,
  ] = await Promise.all([
    db.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        agencyName: true,
        reraNumber: true,
        notifyEmail: true,
        notifySms: true,
        notifySavedSearches: true,
        notifyExpiryReminders: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        createdAt: true,
        updatedAt: true,
        closedAt: true,
      },
    }),
    db.listing.findMany({
      where: { ownerId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        transactionType: true,
        status: true,
        society: true,
        price: true,
        pricePeriod: true,
        deposit: true,
        maintenance: true,
        maintenanceIncluded: true,
        negotiable: true,
        areaValue: true,
        areaType: true,
        areaUnit: true,
        bedrooms: true,
        bathrooms: true,
        balconies: true,
        floor: true,
        totalFloors: true,
        furnishing: true,
        availableFrom: true,
        possessionStatus: true,
        ageYears: true,
        facing: true,
        publishedAt: true,
        expiresAt: true,
        featured: true,
        featuredUntil: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { photos: true, enquiries: true } },
      },
    }),
    db.favorites.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        listingId: true,
        createdAt: true,
        listing: { select: { title: true, status: true } },
      },
    }),
    db.savedSearch.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, filters: true, isActive: true, lastRunAt: true, createdAt: true, updatedAt: true },
    }),
    db.enquiry.findMany({
      where: { seekerId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        listingId: true,
        name: true,
        phone: true,
        message: true,
        consent: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        listing: { select: { title: true } },
      },
    }),
    db.enquiry.findMany({
      where: { providerId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        listingId: true,
        name: true,
        phone: true,
        message: true,
        consent: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        listing: { select: { title: true } },
        leadNotes: { orderBy: { createdAt: "asc" }, select: { note: true, createdAt: true } },
      },
    }),
    db.payment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        amountPaise: true,
        status: true,
        gatewayPaymentId: true,
        gatewayPaymentRef: true,
        receiptNumber: true,
        errorMessage: true,
        failedAt: true,
        attempts: true,
        createdAt: true,
        updatedAt: true,
        plan: { select: { name: true, billingCycle: true } },
        listing: { select: { id: true, title: true } },
        refunds: {
          orderBy: { createdAt: "desc" },
          select: { id: true, gatewayRefundId: true, amountPaise: true, status: true, reason: true, processedAt: true, createdAt: true },
        },
      },
    }),
    db.invoice.findMany({
      where: { userId: user.id },
      orderBy: { issuedAt: "desc" },
      select: {
        id: true,
        amountPaise: true,
        status: true,
        gatewayPaymentId: true,
        issuedAt: true,
        dueAt: true,
        paidAt: true,
        plan: { select: { name: true } },
      },
    }),
    db.report.findMany({
      where: { reporterId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        listingId: true,
        reason: true,
        comment: true,
        status: true,
        outcome: true,
        createdAt: true,
        reviewedAt: true,
        listing: { select: { title: true } },
      },
    }),
    db.agentApplication.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { agencyName: true, contactNote: true, status: true, reviewReason: true, reviewedAt: true, createdAt: true },
    }),
  ]);

  const exportedAt = new Date().toISOString();
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "ACCOUNT_DATA_EXPORTED",
    entityType: "USER",
    entityId: user.id,
    summary: "Downloaded account data.",
    metadata: { format: "json" },
  });

  const body = JSON.stringify(
    {
      exportedAt,
      account,
      listings,
      favourites,
      savedSearches,
      enquiriesSent,
      enquiriesReceived,
      payments,
      invoices,
      reports,
      agentApplication,
    },
    null,
    2,
  );

  await logRequest("GET", "/api/account/export", 200);
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="leloghar-data-${exportedAt.slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { Listing, User } from "@prisma/client";
import { auth } from "@/server/auth";

export const metadata = {
  title: "Dashboard - Leloghar",
};

export default async function DashboardPage() {
  const session = await auth();

  if (!session?.user?.id) {
    notFound();
  }

  const userId = session.user.id;
  const role = session.user.role;

  // Only show dashboard to owners and admins
  if (role !== "OWNER" && role !== "ADMIN") {
    notFound();
  }

  // Get listings owned by this user
  const listings = await db.listing.findMany({
    where: { ownerId: userId },
    include: {
      photos: { orderBy: { sortOrder: "asc" }, take: 1 },
      statusHistory: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  // Get enquiries for this user
  const enquiries = await db.enquiry.findMany({
    where: { providerId: userId },
    orderBy: { createdAt: "desc" },
  });

  // Calculate listing status counts
  const statusCounts: Record<string, number> = {};
  for (const listing of listings) {
    if (!statusCounts[listing.status]) {
      statusCounts[listing.status] = 0;
    }
    statusCounts[listing.status]++;
  }

  // Calculate enquiries by status
  const enquiryStatusCounts: Record<string, number> = {};
  for (const enquiry of enquiries) {
    if (!enquiryStatusCounts[enquiry.status]) {
      enquiryStatusCounts[enquiry.status] = 0;
    }
    enquiryStatusCounts[enquiry.status]++;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {listings.length > 0 && (
          <div className="p-4 rounded-md border border-line bg-surface">
            <h3 className="text-sm font-medium text-ink-soft">Listings</h3>
            <p className="text-2xl font-bold">{listings.length}</p>
          </div>
        )}
        {Object.keys(statusCounts).length > 0 && (
          <div className="p-4 rounded-md border border-line bg-surface">
            <h3 className="text-sm font-medium text-ink-soft">By status</h3>
            <div className="mt-2">
              {Object.entries(statusCounts).map(([status, count]) => (
                <div key={status} className="mb-2 flex items-start">
                  <span className="text-[12px] text-ink-soft">{status}</span>
                  <span className="ml-auto text-2xl font-bold">{count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="p-4 rounded-md border border-line bg-surface">
          <h3 className="text-sm font-medium text-ink-soft">Enquiries</h3>
          <p className="text-2xl font-bold">{enquiries.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-md border border-line bg-surface">
          <h3 className="text-sm font-medium text-ink-soft">Recent enquiries</h3>
          <p className="text-ink-soft mt-2">{enquiries.length > 0 ? `${enquiries.length} new enquiries` : "No enquiries yet"}</p>
        </div>

        <div className="p-4 rounded-md border border-line bg-surface">
          <h3 className="text-sm font-medium text-ink-soft">Listings by status (last 30 days)</h3>
          <p className="text-ink-soft mt-2">(View details in leads)</p>
        </div>
      </div>
    </div>
  );
}
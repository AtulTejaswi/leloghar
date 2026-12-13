import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { statusLabel, statusTone } from "@/server/listings/labels";
import { Badge, EmptyState } from "@/components/ui";
import { formatDate, formatRupees } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

/** Owner home: counts, recent enquiries and the newest listings. */
export default async function DashboardPage() {
  const user = await requireUser();

  const [listings, enquiries] = await Promise.all([
    db.listing.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { photos: { orderBy: { sortOrder: "asc" }, take: 1 }, locality: { select: { name: true } } },
    }),
    db.enquiry.findMany({
      where: { providerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { listing: { select: { title: true } } },
    }),
  ]);

  const published = listings.filter((listing) => listing.status === "PUBLISHED").length;
  const waiting = listings.filter((listing) => listing.status === "PENDING_REVIEW").length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl">Your dashboard</h1>
        <p className="mt-1 text-sm text-ink-soft">Hello, {user.name}.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Live listings", value: published },
          { label: "In review", value: waiting },
          { label: "All listings", value: listings.length },
          { label: "Enquiries", value: enquiries.length },
        ].map((tile) => (
          <div key={tile.label} className="rounded-md border border-line bg-surface p-3">
            <p className="text-[13px] text-ink-soft">{tile.label}</p>
            <p className="mt-1 text-2xl font-semibold">{tile.value}</p>
          </div>
        ))}
      </div>

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg">Recent listings</h2>
          <Link href="/dashboard/listings" className="text-sm text-brand hover:underline">
            All listings
          </Link>
        </div>

        {listings.length === 0 ? (
          <EmptyState
            title="No listings yet"
            description="Post a property. A person reviews it before it goes live."
            action={
              <Link href="/dashboard/listings/new" className="text-sm font-medium text-brand hover:underline">
                Post a property
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-surface">
            {listings.map((listing) => (
              <li key={listing.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/listings/${listing.id}/edit`} className="block truncate text-sm font-medium hover:text-brand">
                    {listing.title || "Untitled draft"}
                  </Link>
                  <p className="text-[13px] text-ink-soft">
                    {[listing.locality?.name, listing.price ? formatRupees(listing.price) : null]
                      .filter(Boolean)
                      .join(" · ") || "No details yet"}
                  </p>
                </div>
                <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Recent enquiries</h2>
        {enquiries.length === 0 ? (
          <p className="text-sm text-ink-soft">No enquiries yet. They appear here when someone writes about a home.</p>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-surface text-sm">
            {enquiries.map((enquiry) => (
              <li key={enquiry.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                <span>
                  {enquiry.name} · {enquiry.listing?.title ?? "listing"}
                </span>
                <span className="text-ink-soft">{formatDate(enquiry.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

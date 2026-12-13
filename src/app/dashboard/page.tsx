import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Clock3, House, Inbox, ListChecks } from "lucide-react";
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

  const tiles = [
    { label: "Live listings", value: published, icon: House },
    { label: "In review", value: waiting, icon: Clock3 },
    { label: "All listings", value: listings.length, icon: ListChecks },
    { label: "Enquiries", value: enquiries.length, icon: Inbox },
  ];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-clay uppercase">Owner area</p>
          <h1 className="mt-1 text-3xl sm:text-4xl">Your dashboard</h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            Hello, {user.name}. Here is what is happening with your homes.
          </p>
        </div>
        <Link
          href="/dashboard/listings/new"
          className="inline-flex h-11 w-fit items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-brand bg-brand px-4 text-[15px] font-medium text-white transition-colors hover:border-brand-dark hover:bg-brand-dark"
        >
          Post a property
          <ArrowUpRight className="size-4" aria-hidden strokeWidth={1.75} />
        </Link>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <div
              key={tile.label}
              className="rounded-[var(--radius-md)] border border-line bg-surface p-4 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-medium tracking-[0.08em] text-ink-soft uppercase">{tile.label}</p>
                <Icon className="size-4 text-ink-faint" aria-hidden strokeWidth={1.5} />
              </div>
              <p className="num mt-2 font-display text-4xl leading-none text-ink">{tile.value}</p>
            </div>
          );
        })}
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl">Recent listings</h2>
          <Link href="/dashboard/listings" className="text-sm font-medium text-brand hover:underline">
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
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
            {listings.map((listing) => (
              <li key={listing.id}>
                <Link
                  href={`/dashboard/listings/${listing.id}/edit`}
                  className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-brand-soft/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">
                      {listing.title || "Untitled draft"}
                    </p>
                    <p className="mt-0.5 text-[13px] text-ink-soft">
                      {[listing.locality?.name, listing.price ? formatRupees(listing.price) : null]
                        .filter(Boolean)
                        .join(" · ") || "No details yet"}
                    </p>
                  </div>
                  <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl">Recent enquiries</h2>
          <Link href="/dashboard/leads" className="text-sm font-medium text-brand hover:underline">
            All enquiries
          </Link>
        </div>
        {enquiries.length === 0 ? (
          <p className="rounded-[var(--radius-md)] border border-dashed border-line bg-surface/70 px-4 py-5 text-sm text-ink-soft">
            No enquiries yet. They appear here when someone writes about a home.
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface text-sm">
            {enquiries.map((enquiry) => (
              <li key={enquiry.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
                <span className="min-w-0">
                  <span className="font-medium text-ink">{enquiry.name}</span>
                  <span className="text-ink-soft"> · {enquiry.listing?.title ?? "listing"}</span>
                </span>
                <span className="text-[13px] text-ink-faint">{formatDate(enquiry.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { statusLabel, statusTone } from "@/server/listings/labels";
import { listingStatusAction } from "@/app/actions/listings";
import { Badge, ButtonLink, EmptyState, Icon, PageHeader } from "@/components/ui";
import { formatDate, formatShortPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

const DAY_MS = 24 * 60 * 60 * 1000;
const OWNER_ROLES = ["OWNER", "AGENT", "ADMIN"] as const;

function daysUntil(date: Date, now: Date): number {
  return Math.ceil((date.getTime() - now.getTime()) / DAY_MS);
}

function expiryText(date: Date, now: Date): string {
  const days = daysUntil(date, now);
  if (days <= 0) return "Expires today";
  if (days === 1) return "Expires in 1 day";
  return `Expires in ${days} days`;
}

type AttentionItem = { key: string; title: string; detail: string; action: ReactNode };

/** Owner home: what needs action now, then the newest listings and enquiries. */
export default async function DashboardPage() {
  const user = await requireUser([...OWNER_ROLES]);
  const now = new Date();
  const soon = new Date(now.getTime() + 7 * DAY_MS);

  const [changes, expiring, newEnquiries, newCount, listings, enquiries] = await Promise.all([
    db.listing.findMany({
      where: { ownerId: user.id, status: "NEEDS_CHANGES" },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        statusHistory: {
          where: { toStatus: "NEEDS_CHANGES", reason: { not: null } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { reason: true },
        },
      },
    }),
    db.listing.findMany({
      where: { ownerId: user.id, status: "PUBLISHED", expiresAt: { not: null, lte: soon } },
      orderBy: { expiresAt: "asc" },
      select: { id: true, title: true, expiresAt: true },
    }),
    db.enquiry.findMany({
      where: { providerId: user.id, status: "NEW" },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { listing: { select: { title: true } } },
    }),
    db.enquiry.count({ where: { providerId: user.id, status: "NEW" } }),
    db.listing.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: {
        photos: { where: { kind: "PHOTO" }, orderBy: { sortOrder: "asc" }, take: 1 },
        locality: { select: { name: true } },
      },
    }),
    db.enquiry.findMany({
      where: { providerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { listing: { select: { title: true } } },
    }),
  ]);

  const attention: AttentionItem[] = [];

  for (const listing of changes) {
    const label = listing.title || "Untitled draft";
    const reason = listing.statusHistory[0]?.reason;
    attention.push({
      key: `changes-${listing.id}`,
      title: `Fix “${label}”`,
      detail: reason ? `Changes requested: ${reason}` : "The review team asked for changes.",
      action: (
        <ButtonLink href={`/dashboard/listings/${listing.id}/edit`} variant="secondary" size="sm">
          Open listing
        </ButtonLink>
      ),
    });
  }

  for (const listing of expiring) {
    if (!listing.expiresAt) continue;
    const label = listing.title || "Untitled listing";
    attention.push({
      key: `expiring-${listing.id}`,
      title: `Renew “${label}”`,
      detail: `${expiryText(listing.expiresAt, now)}. Renew to keep it in search.`,
      action: (
        <form action={listingStatusAction}>
          <input type="hidden" name="listingId" value={listing.id} />
          <input type="hidden" name="intent" value="renew" />
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-sm text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <Icon name="clock" size={16} />
            Renew
          </button>
        </form>
      ),
    });
  }

  for (const enquiry of newEnquiries) {
    attention.push({
      key: `enquiry-${enquiry.id}`,
      title: `New enquiry from ${enquiry.name}`,
      detail: `About ${enquiry.listing?.title || "your listing"} · ${formatDate(enquiry.createdAt)}`,
      action: (
        <ButtonLink href={`/dashboard/leads?enquiry=${enquiry.id}`} variant="secondary" size="sm">
          Open enquiry
        </ButtonLink>
      ),
    });
  }

  if (newCount > newEnquiries.length) {
    attention.push({
      key: "more-enquiries",
      title: `${newCount - newEnquiries.length} more new ${
        newCount - newEnquiries.length === 1 ? "enquiry" : "enquiries"
      }`,
      detail: "Open the inbox to see all of them.",
      action: (
        <ButtonLink href="/dashboard/leads?status=New" variant="secondary" size="sm">
          All new enquiries
        </ButtonLink>
      ),
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Owner area"
        title="Your dashboard"
        description={`Hello, ${user.name}. Here is what needs your attention and what is happening with your homes.`}
        actions={
          <ButtonLink href="/dashboard/listings/new">
            Post a property
            <Icon name="arrow-up-right" size={16} />
          </ButtonLink>
        }
      />

      <section className="flex flex-col gap-3" aria-labelledby="attention-heading">
        <h2 id="attention-heading" className="text-xl">
          Needs your attention
        </h2>
        {attention.length === 0 ? (
          <EmptyState
            icon={<Icon name="check-circle" size={20} />}
            title="Nothing needs your attention"
            description="Changes requested by the review team, listings that expire in the next 7 days and new enquiries appear here."
          />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
            {attention.map((item) => (
              <li key={item.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[13px] text-ink-soft">{item.detail}</p>
                </div>
                <div className="shrink-0">{item.action}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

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
                    <p className="truncate font-medium text-ink">{listing.title || "Untitled draft"}</p>
                    <p className="mt-0.5 text-[13px] text-ink-soft">
                      {[listing.locality?.name, listing.price ? formatShortPrice(listing.price, listing.pricePeriod) : null]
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
              <li key={enquiry.id}>
                <Link
                  href={`/dashboard/leads?enquiry=${enquiry.id}`}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 transition-colors hover:bg-brand-soft/40"
                >
                  <span className="min-w-0">
                    <span className="font-medium text-ink">{enquiry.name}</span>
                    <span className="text-ink-soft"> · {enquiry.listing?.title ?? "listing"}</span>
                  </span>
                  <span className="text-[13px] text-ink-faint">{formatDate(enquiry.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

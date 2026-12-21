import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/require";
import { adminCounts, listingQueue } from "@/server/admin/queries";
import { formatDate, formatRupees } from "@/lib/format";
import { EmptyState, PageHeader } from "@/components/ui";
import { statusLabel } from "@/server/listings/labels";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHomePage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const params = await searchParams;
  const [counts, queue] = await Promise.all([adminCounts(), listingQueue("PENDING_REVIEW", 1)]);

  const cards = [
    { label: "Waiting for review", value: counts.pending, href: "/admin/listings" },
    { label: "Open reports", value: counts.openReports, href: "/admin/reports" },
    { label: "Agent requests", value: counts.agentApplications, href: "/admin/agents" },
    { label: "Visit requests", value: counts.verificationRequests, href: "/admin/verifications" },
    { label: "Suspended listings", value: counts.suspendedListings, href: "/admin/listings?status=SUSPENDED" },
    { label: "Suspended users", value: counts.suspendedUsers, href: "/admin/users" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        bordered={false}
        title="Overview"
        description="Counts, and the oldest listings waiting for a decision."
      />
      {params.ok ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Done. The action is in the audit log.
        </p>
      ) : null}

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((card) => (
          <li key={card.label}>
            <Link
              href={card.href}
              className="block rounded-md border border-line bg-surface p-3 hover:border-brand"
            >
              <span className="block text-2xl font-semibold text-ink">{card.value}</span>
              <span className="mt-0.5 block text-[13px] text-ink-soft">{card.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg">Oldest in the queue</h2>
          <Link href="/admin/listings" className="text-sm text-brand hover:underline">
            Open the queue
          </Link>
        </div>

        {queue.rows.length === 0 ? (
          <EmptyState title="Nothing is waiting" description="Every submitted listing has a decision." />
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface">
            {queue.rows.slice(0, 5).map((listing) => (
              <li key={listing.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <Link href={`/admin/listings/${listing.id}`} className="truncate font-medium text-ink hover:text-brand">
                    {listing.title || "Untitled listing"}
                  </Link>
                  <p className="text-[13px] text-ink-soft">
                    {[
                      listing.locality?.name,
                      listing.price ? formatRupees(listing.price) : null,
                      listing.owner?.name,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span className="text-[13px] text-ink-faint">
                  {statusLabel[listing.status]} · {formatDate(listing.updatedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

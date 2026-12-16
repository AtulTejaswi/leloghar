import type { Metadata } from "next";
import Link from "next/link";
import type { ListingStatus } from "@prisma/client";
import { requireAdmin } from "@/server/admin/require";
import { listingQueue } from "@/server/admin/queries";
import { formatDate, formatRupees } from "@/lib/format";
import { Badge, EmptyState, Pagination } from "@/components/ui";
import { statusLabel, statusTone } from "@/server/listings/labels";
import { photoUrl } from "@/server/storage/images";

export const metadata: Metadata = { title: "Review queue" };

const TABS: { status: ListingStatus; label: string }[] = [
  { status: "PENDING_REVIEW", label: "Waiting for review" },
  { status: "SUSPENDED", label: "Suspended" },
  { status: "NEEDS_CHANGES", label: "Changes asked" },
  { status: "REJECTED", label: "Rejected" },
];

function parseStatus(value: string | string[] | undefined): ListingStatus {
  const found = TABS.find((tab) => tab.status === value);
  return found?.status ?? "PENDING_REVIEW";
}

export default async function ReviewQueuePage({ searchParams }: PageProps<"/admin/listings">) {
  await requireAdmin();
  const params = await searchParams;
  const status = parseStatus(params.status);
  const page = Math.max(1, Number(params.page ?? 1) || 1);
  const { rows, total, pageSize } = await listingQueue(status, page);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl">Review queue</h2>
        <p className="text-[13px] text-ink-soft">
          {total} listing{total === 1 ? "" : "s"} · oldest first
        </p>
      </div>

      {params.ok ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Decision saved. The owner has been told and the audit log has the entry.
        </p>
      ) : null}

      <nav aria-label="Queue filter" className="flex flex-wrap gap-2 text-sm">
        {TABS.map((tab) => (
          <Link
            key={tab.status}
            href={`/admin/listings?status=${tab.status}`}
            className={`rounded-sm border px-2.5 py-1 ${
              tab.status === status ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface hover:border-brand"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <EmptyState
          title={status === "PENDING_REVIEW" ? "Nothing is waiting" : "Nothing here"}
          description={
            status === "PENDING_REVIEW"
              ? "Every submitted listing has a decision. New submissions land here."
              : "No listing has this status right now."
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((listing) => {
            const cover = listing.photos[0];
            return (
              <li key={listing.id} className="rounded-md border border-line bg-surface">
                <Link href={`/admin/listings/${listing.id}`} className="flex gap-3 p-3 hover:border-brand">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-sm bg-line-soft">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element -- our own image service
                      <img src={photoUrl(cover.storageKey, "thumb")} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-[11px] text-ink-faint">
                        No photo
                      </span>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
                      <span className="text-[13px] text-ink-faint">Waiting since {formatDate(listing.updatedAt)}</span>
                    </div>
                    <p className="truncate font-medium text-ink">{listing.title || "Untitled listing"}</p>
                    <p className="text-sm text-ink-soft">
                      {[
                        listing.price ? `${formatRupees(listing.price)}${listing.pricePeriod === "MONTH" ? " / month" : ""}` : "No price",
                        listing.bedrooms !== null ? `${listing.bedrooms} BHK` : null,
                        listing.locality?.name,
                        listing.propertyType?.name,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="text-[13px] text-ink-soft">
                      By {listing.owner?.name}
                      {listing.owner?.role === "AGENT" ? " (agent)" : ""}
                      {listing.owner?.email ? ` · ${listing.owner.email}` : ""}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        buildHref={(next) => `/admin/listings?status=${status}&page=${next}`}
      />
    </div>
  );
}

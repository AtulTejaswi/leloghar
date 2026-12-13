import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Eye, Pencil, Plus } from "lucide-react";
import { requireUser } from "@/server/auth/require";
import { listOwnerListings } from "@/server/listings/queries";
import { areaTypeLabel, areaUnitLabel, bhkLabel, statusLabel, statusTone } from "@/server/listings/labels";
import { formatDate, formatRupees } from "@/lib/format";
import { Badge, Button, EmptyState } from "@/components/ui";
import { PhotoPlaceholder } from "@/components/listings/PhotoPlaceholder";
import { deleteListingAction, listingStatusAction } from "@/app/actions/listings";
import { photoUrl } from "@/server/storage/images";

export const metadata: Metadata = { title: "My listings" };

const actionClass =
  "inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-sm text-ink transition-colors hover:border-brand hover:text-brand";
const dangerClass =
  "inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] border border-danger/50 bg-surface px-3 text-sm text-danger transition-colors hover:border-danger hover:bg-danger hover:text-white";

export default async function MyListingsPage({ searchParams }: PageProps<"/dashboard/listings">) {
  const user = await requireUser();
  const listings = await listOwnerListings(user.id);
  const params = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-clay uppercase">Owner area</p>
          <h1 className="mt-1 text-3xl sm:text-4xl">My listings</h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            {listings.length === 0
              ? "Post a property and a person reviews it before it goes live."
              : `${listings.length} ${listings.length === 1 ? "listing" : "listings"}. Live ones appear in search.`}
          </p>
        </div>
        <Link href="/dashboard/listings/new">
          <Button size="sm">
            <Plus className="size-4" aria-hidden strokeWidth={2} />
            Post a property
          </Button>
        </Link>
      </header>

      {params.submitted ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-brand/25 bg-brand-soft px-3 py-2.5 text-sm text-brand-dark"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden strokeWidth={1.75} />
          Listing sent for review. You get an email when a decision is made.
        </p>
      ) : null}
      {params.saved ? (
        <p role="status" className="rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2.5 text-sm text-ink-soft">
          Listing updated.
        </p>
      ) : null}
      {params.deleted ? (
        <p role="status" className="rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2.5 text-sm text-ink-soft">
          Draft deleted.
        </p>
      ) : null}

      {listings.length === 0 ? (
        <EmptyState
          title="No listings yet"
          description="Post your first property. You can save a draft and finish it later."
          action={
            <Link href="/dashboard/listings/new" className="text-sm font-medium text-brand hover:underline">
              Post a property
            </Link>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {listings.map((listing) => {
            const cover = listing.photos[0];
            const price = listing.price
              ? `${formatRupees(listing.price)}${listing.pricePeriod === "MONTH" ? " / month" : ""}`
              : "Price not set";
            const area =
              listing.areaValue && listing.areaType && listing.areaUnit
                ? `${listing.areaValue.toLocaleString("en-IN")} ${areaUnitLabel[listing.areaUnit]} ${
                    areaTypeLabel[listing.areaType].toLowerCase()
                  }`
                : null;
            const title =
              listing.title || `${listing.propertyType?.name ?? "Property"} in ${listing.locality?.name ?? "Pune"}`;

            return (
              <li
                key={listing.id}
                className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-[var(--shadow-card)]"
              >
                <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-stretch sm:gap-4 sm:p-4">
                  <div className="h-36 w-full shrink-0 overflow-hidden rounded-[var(--radius-sm)] sm:h-auto sm:w-40">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element -- our own image service
                      <img
                        src={photoUrl(cover.storageKey, "thumb")}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <PhotoPlaceholder className="h-full min-h-24 w-full" label="No photo" />
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
                      <span className="text-[12px] text-ink-faint">Updated {formatDate(listing.updatedAt)}</span>
                    </div>
                    <Link
                      href={`/dashboard/listings/${listing.id}/edit`}
                      className="font-display text-xl leading-snug text-ink hover:text-brand"
                    >
                      {title}
                    </Link>
                    <p className="num text-[15px] font-semibold text-ink">{price}</p>
                    <p className="text-[13px] text-ink-soft">
                      {[bhkLabel(listing.bedrooms), area, listing.locality?.name].filter(Boolean).join(" · ")}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Link href={`/dashboard/listings/${listing.id}/edit`} className={actionClass}>
                        <Pencil className="size-3.5" aria-hidden strokeWidth={1.75} />
                        Edit
                      </Link>
                      <Link href={`/dashboard/listings/${listing.id}/preview`} className={actionClass}>
                        <Eye className="size-3.5" aria-hidden strokeWidth={1.75} />
                        Preview
                      </Link>

                      {listing.status === "PUBLISHED" ? (
                        <StatusButton listingId={listing.id} intent="pause" label="Pause" />
                      ) : null}
                      {listing.status === "PAUSED" ? (
                        <StatusButton listingId={listing.id} intent="resume" label="Resume" />
                      ) : null}
                      {["PUBLISHED", "PAUSED"].includes(listing.status) ? (
                        <StatusButton listingId={listing.id} intent="close" label="Mark sold or rented" />
                      ) : null}
                      {listing.status === "EXPIRED" ? (
                        <StatusButton listingId={listing.id} intent="renew" label="Renew" />
                      ) : null}
                      {listing.status === "DRAFT" ? (
                        <form action={deleteListingAction}>
                          <input type="hidden" name="listingId" value={listing.id} />
                          <button type="submit" className={dangerClass}>
                            Delete
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function StatusButton({ listingId, intent, label }: { listingId: string; intent: string; label: string }) {
  return (
    <form action={listingStatusAction}>
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="intent" value={intent} />
      <button type="submit" className={actionClass}>
        {label}
      </button>
    </form>
  );
}

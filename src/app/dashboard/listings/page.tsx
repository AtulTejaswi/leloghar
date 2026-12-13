import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { listOwnerListings } from "@/server/listings/queries";
import { areaTypeLabel, areaUnitLabel, bhkLabel, statusLabel, statusTone } from "@/server/listings/labels";
import { formatDate, formatRupees } from "@/lib/format";
import { Badge, Button, EmptyState } from "@/components/ui";
import { deleteListingAction, listingStatusAction } from "@/app/actions/listings";
import { photoUrl } from "@/server/storage/images";

export const metadata: Metadata = { title: "My listings" };

export default async function MyListingsPage({ searchParams }: PageProps<"/dashboard/listings">) {
  const user = await requireUser();
  const listings = await listOwnerListings(user.id);
  const params = await searchParams;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">My listings</h1>
        <Link href="/dashboard/listings/new">
          <Button size="sm">Post a property</Button>
        </Link>
      </div>

      {params.submitted ? (
        <p role="status" className="rounded-sm border border-brand/30 bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Listing sent for review. You get an email when a decision is made.
        </p>
      ) : null}
      {params.saved ? (
        <p role="status" className="rounded-sm border border-line bg-surface px-3 py-2 text-sm text-ink-soft">
          Listing updated.
        </p>
      ) : null}
      {params.deleted ? (
        <p role="status" className="rounded-sm border border-line bg-surface px-3 py-2 text-sm text-ink-soft">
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
              <li key={listing.id} className="rounded-md border border-line bg-surface">
                <div className="flex flex-col gap-3 p-3 sm:flex-row">
                  <div className="h-20 w-full shrink-0 overflow-hidden rounded-sm bg-line-soft sm:w-28">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element -- our own image service
                      <img
                        src={photoUrl(cover.storageKey, "thumb")}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
                      <span className="text-[13px] text-ink-faint">Updated {formatDate(listing.updatedAt)}</span>
                    </div>
                    <Link href={`/dashboard/listings/${listing.id}/edit`} className="truncate font-medium text-ink hover:text-brand">
                      {title}
                    </Link>
                    <p className="text-sm text-ink-soft">
                      {[price, bhkLabel(listing.bedrooms), area, listing.locality?.name].filter(Boolean).join(" · ")}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-start gap-2">
                    <Link
                      href={`/dashboard/listings/${listing.id}/edit`}
                      className="rounded-sm border border-line px-2.5 py-1 text-sm hover:border-brand"
                    >
                      Edit
                    </Link>
                    <Link
                      href={`/dashboard/listings/${listing.id}/preview`}
                      className="rounded-sm border border-line px-2.5 py-1 text-sm hover:border-brand"
                    >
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
                        <button type="submit" className="rounded-sm border border-danger px-2.5 py-1 text-sm text-danger hover:bg-danger hover:text-white">
                          Delete
                        </button>
                      </form>
                    ) : null}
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
      <button type="submit" className="rounded-sm border border-line px-2.5 py-1 text-sm hover:border-brand">
        {label}
      </button>
    </form>
  );
}

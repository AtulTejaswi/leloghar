import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { site } from "@/config/site";
import { getPublicListing } from "@/server/listings/queries";
import { areaTypeLabel, areaUnitLabel, reportReasonLabel } from "@/server/listings/labels";
import { ListingDetail } from "@/components/listings/ListingDetail";
import { ShareButton } from "@/components/listings/ShareButton";
import { reportListingAction } from "@/app/actions/reports";

export async function generateMetadata({ params }: PageProps<"/property/[id]">): Promise<Metadata> {
  const { id } = await params;
  const listing = await getPublicListing(id);
  if (!listing) return { title: "Listing not found" };

  const bits = [
    listing.bedrooms ? `${listing.bedrooms} BHK` : null,
    listing.propertyType?.name,
    listing.locality?.name,
    site.city,
  ].filter(Boolean);

  return {
    title: listing.title || `Property in ${listing.locality?.name ?? site.city}`,
    description: `${bits.join(" · ")}. ${listing.description.slice(0, 150)}`.trim(),
  };
}

/** The public property page (SRCH-07 to SRCH-10). Only PUBLISHED listings appear. */
export default async function PropertyPage({ params, searchParams }: PageProps<"/property/[id]">) {
  const { id } = await params;
  const listing = await getPublicListing(id);
  if (!listing) notFound();

  const query = await searchParams;
  const requested = Number(Array.isArray(query.photo) ? query.photo[0] : query.photo);
  const photoIndex =
    Number.isInteger(requested) && requested >= 0 && requested < listing.photos.length ? requested : 0;

  const reported = query.reported === "1";
  const error = typeof query.err === "string" ? query.err : null;

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const shareUrl = `${proto}://${host}/property/${listing.id}`;

  const areaNote =
    listing.areaValue && listing.areaType && listing.areaUnit
      ? `${listing.areaValue.toLocaleString("en-IN")} ${areaUnitLabel[listing.areaUnit]} ${areaTypeLabel[
          listing.areaType
        ].toLowerCase()}`
      : null;

  return (
    <div className="flex flex-col gap-5 py-2">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href={`/search?type=${listing.transactionType === "RENT" ? "rent" : "buy"}`} className="hover:text-brand">
          {listing.transactionType === "RENT" ? "Homes for rent" : "Homes for sale"}
        </Link>
        <span aria-hidden> / </span>
        <span>{listing.locality?.name ?? site.city}</span>
        {areaNote ? (
          <>
            <span aria-hidden> / </span>
            <span>{areaNote}</span>
          </>
        ) : null}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-surface px-3 py-2">
        <ShareButton url={shareUrl} />
        <p className="text-[13px] text-ink-soft">
          Every new listing is checked by a person before it goes live.
        </p>
      </div>

      <ListingDetail listing={listing} photoIndex={photoIndex} photoHref={(index) => `?photo=${index}`} />

      <section className="rounded-md border border-line bg-surface p-4">
        <h2 className="text-base">Something wrong with this listing?</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Tell the review team. Reports go to a person, not a bot.
        </p>

        {reported ? (
          <p role="status" className="mt-3 rounded-sm border border-brand/30 bg-brand-soft px-3 py-2 text-sm text-brand-dark">
            Thank you. The review team will look at this listing.
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="mt-3 rounded-sm border border-danger/40 bg-[#fdeceb] px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <details className="mt-3">
          <summary className="inline-flex cursor-pointer items-center rounded-sm border border-line px-3 py-1.5 text-sm font-medium text-ink hover:border-brand hover:text-brand">
            Report this listing
          </summary>

          <form action={reportListingAction} className="mt-3 flex max-w-lg flex-col gap-3">
            <input type="hidden" name="listingId" value={listing.id} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="report-reason" className="text-sm font-medium text-ink">
                What is wrong?
              </label>
              <select
                id="report-reason"
                name="reason"
                required
                defaultValue=""
                className="h-10 rounded-sm border border-line bg-surface px-2 text-[15px]"
              >
                <option value="" disabled>
                  Choose a reason
                </option>
                {Object.entries(reportReasonLabel).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="report-comment" className="text-sm font-medium text-ink">
                More detail <span className="font-normal text-ink-soft">(optional)</span>
              </label>
              <textarea
                id="report-comment"
                name="comment"
                rows={3}
                maxLength={1000}
                className="rounded-sm border border-line bg-surface px-3 py-2 text-[15px]"
                placeholder="For example: the flat is already rented, the owner's phone is wrong."
              />
            </div>

            <button
              type="submit"
              className="h-9 self-start rounded-sm border border-brand bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
            >
              Send report
            </button>
          </form>
        </details>
      </section>
    </div>
  );
}

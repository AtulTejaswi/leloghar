import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { site } from "@/config/site";
import { getPublicListing } from "@/server/listings/queries";
import { areaTypeLabel, areaUnitLabel, reportReasonLabel } from "@/server/listings/labels";
import { formatRupees } from "@/lib/format";
import { ListingDetail } from "@/components/listings/ListingDetail";
import { ShareButton } from "@/components/listings/ShareButton";
import { reportListingAction } from "@/app/actions/reports";
import { searchListings } from "@/server/listings/search";
import { photoUrl } from "@/server/storage/images";
import type { SearchQuery } from "@/server/listings/search";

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

  // Similar listings: same locality and property type, published, excluding current listing
  const similarQuery: SearchQuery = {
    type: listing.transactionType === "RENT" ? "RENT" : "BUY",
    locality: listing.locality?.slug,
    propertyType: listing.propertyType?.slug,
    areaUnit: listing.areaUnit ?? "SQ_FT",
    areaMin: listing.areaValue ? listing.areaValue - 100 : undefined,
    areaMax: listing.areaValue ? listing.areaValue + 100 : undefined,
    ready: listing.transactionType === "RENT" ? true : false,
    sort: "newest",
    page: 1,
  };
  const similarListings = await searchListings(similarQuery);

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

      {similarListings.rows.length > 0 && (
        <section className="mb-4">
          <h2 className="text-base">You might also like</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {similarListings.rows.map((similar) => (
              <div key={similar.id} className="border-b border-line pb-3 last:border-0 last:pb-0">
                <Link href={`/property/${similar.id}`} className="text-sm text-ink hover:text-brand">
                  <img
                    src={photoUrl(similar.photos[0].storageKey, "card")}
                    alt={similar.title || "Property photo"}
                    width={120}
                    height={90}
                    className="aspect-[4/3] object-cover rounded-md border-line mb-2"
                    loading="lazy"
                  />
                  <div>
                    <p className="font-semibold text-ink overflow-hidden text-ellipsis max-w-xs">{similar.title || "Untitled"}</p>
                    <p className="text-[12px] text-ink-soft overflow-hidden text-ellipsis max-w-xs">{similar.locality?.name}, {similar.bedrooms?.toString() || ""} BHK</p>
                    <p className="text-[12px] text-ink-soft">{formatRupees(similar.price ?? 0) ?? "Price on request"}</p>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Enquiry form */}
      <section className="rounded-md border border-line bg-surface p-4">
        <h2 className="text-base">Send an enquiry</h2>
        {session?.user?.id ? (
          <form action={createEnquiry} className="mt-4 space-y-3">
            <input type="hidden" name="listingId" value={listing.id} />
            <div className="grid gap-2">
              <div className="col-span-2 sm:col-span-2">
                <label htmlFor="enquiry-name" className="text-sm font-medium text-ink">
                  Name
                </label>
                <input
                  id="enquiry-name"
                  name="name"
                  type="text"
                  required
                  className="h-10 rounded-sm border border-line bg-surface px-3 text-sm text-ink"
                  defaultValue={session?.user?.name ?? ""}
                />
              </div>
              <div className="col-span-2 sm:col-span-2">
                <label htmlFor="enquiry-phone" className="text-sm font-medium text-ink">
                  Phone
                </label>
                <input
                  id="enquiry-phone"
                  name="phone"
                  type="tel"
                  required
                  className="h-10 rounded-sm border border-line bg-surface px-3 text-sm text-ink"
                />
                {session?.user?.role === "SEEKER" && (
                  <p className="text-[12px] text-ink-soft mt-1">
                    Your phone will be revealed to the provider after submission.
                  </p>
                )}
              </div>
              <div className="col-span-2 sm:col-span-2">
                <label htmlFor="enquiry-message" className="text-sm font-medium text-ink">
                  Message
                </label>
                <textarea
                  id="enquiry-message"
                  name="message"
                  rows={3}
                  required
                  className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-sm text-ink resize-none"
                  placeholder="Tell the owner what you're looking for..."
                ></textarea>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="form-check form-switch">
                <input
                  type="checkbox"
                  name="consent"
                  required
                  className="form-check-input"
                  id="enquiry-consent"
                />
                <label htmlFor="enquiry-consent" className="text-[12px] font-medium text-ink">
                  I consent to the provider contacting me
                </label>
              </div>
              <button
                type="submit"
                className="flex-1 h-10 rounded-sm border border-brand bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
              >
                Send enquiry
              </button>
            </div>
          </form>
        ) : (
          <div>
            <p className="text-sm text-ink-soft">
              Log in to send an enquiry. Your phone number will be revealed to the provider after login.
            </p>
            <Link href="/login" className="text-[12px] text-brand hover:text-brand-600 underline">
              Log in
            </Link>
          </div>
        )}
        {session?.user?.role === "SEEKER" && (
          <section className="rounded-md border border-line bg-surface p-4 mt-4">
            <h2 className="text-base">Phone Reveal</h2>
            <p className="text-sm text-ink-soft mb-3">
              After submitting an enquiry, you can reveal your phone number to the provider.
            </p>
            <button
              onClick={() => window.location.href = `/api/phone-reveal?listingId=${listing.id}`}
              className="w-full h-10 rounded-sm border border-brand bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
            >
              Show my phone number to the provider
            </button>
            <p className="text-[12px] text-ink-soft mt-2">
              Rate limit: 3 reveals per hour. Your phone will be logged in the PhoneReveal table.
            </p>
          </section>
        )}
      </section>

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

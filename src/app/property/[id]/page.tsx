import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Phone, ShieldCheck } from "lucide-react";
import { site } from "@/config/site";
import { getPublicListing } from "@/server/listings/queries";
import { areaTypeLabel, areaUnitLabel, pricePeriodLabel, reportReasonLabel } from "@/server/listings/labels";
import { ListingDetail } from "@/components/listings/ListingDetail";
import { ListingCard } from "@/components/listings/ListingCard";
import { ShareButton } from "@/components/listings/ShareButton";
import { Badge, Checkbox } from "@/components/ui";
import { reportListingAction } from "@/app/actions/reports";
import { createEnquiryAction } from "@/app/actions/enquiries";
import { searchListings } from "@/server/listings/search";
import { getCurrentUser } from "@/server/auth/session";
import { formatDate, formatRupees } from "@/lib/format";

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

  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);

  const requested = Number(Array.isArray(query.photo) ? query.photo[0] : query.photo);
  const photoIndex =
    Number.isInteger(requested) && requested >= 0 && requested < listing.photos.length ? requested : 0;

  const reported = query.reported === "1";
  const sent = query.sent === "1";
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

  // Same transaction, locality and property type. Never the listing itself.
  const similar = listing.locality
    ? await searchListings({
        type: listing.transactionType === "RENT" ? "RENT" : "BUY",
        locality: listing.locality.slug,
        propertyType: listing.propertyType?.slug,
        areaUnit: listing.areaUnit ?? "SQ_FT",
        ready: false,
        sort: "newest",
        page: 1,
      })
    : null;
  const similarRows = (similar?.rows ?? []).filter((row) => row.id !== listing.id).slice(0, 3);

  const posterLabel = listing.owner?.role === "AGENT" ? "Agent" : "Owner";

  return (
    <div className="flex flex-col gap-6 pb-16 lg:pb-0">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/" className="hover:text-brand">
          Home
        </Link>
        <span aria-hidden> / </span>
        <Link
          href={`/search?type=${listing.transactionType === "RENT" ? "rent" : "buy"}`}
          className="hover:text-brand"
        >
          {listing.transactionType === "RENT" ? "Rent" : "Buy"}
        </Link>
        <span aria-hidden> / </span>
        <span>{listing.locality?.name ?? site.city}</span>
        {areaNote ? (
          <>
            <span aria-hidden> / </span>
            <span className="text-ink-faint">{areaNote}</span>
          </>
        ) : null}
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <ListingDetail listing={listing} photoIndex={photoIndex} photoHref={(index) => `?photo=${index}`} />

          <section className="mt-8 rounded-[var(--radius-md)] border border-line bg-surface p-4">
            <h2 className="text-base">Something wrong with this listing?</h2>
            <p className="mt-1 text-sm text-ink-soft">Tell the review team. Reports go to a person, not a bot.</p>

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
              <summary className="cursor-pointer text-sm font-medium text-brand">Report this listing</summary>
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
                    className="h-11 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[15px]"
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
                    className="rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-[15px]"
                    placeholder="For example: the flat is already rented, the owner's phone is wrong."
                  />
                </div>

                <button
                  type="submit"
                  className="h-10 self-start rounded-[var(--radius-sm)] border border-brand bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
                >
                  Send report
                </button>
              </form>
            </details>
          </section>
        </div>

        <aside className="flex flex-col gap-3 lg:sticky lg:top-24 lg:self-start">
          <section id="enquiry" className="rounded-[var(--radius-md)] border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="brand">Posted by {posterLabel}</Badge>
              <ShareButton url={shareUrl} />
            </div>

            <p className="mt-3 text-sm font-medium text-ink">{listing.owner?.name ?? "Owner"}</p>
            {listing.owner?.agencyName ? <p className="text-[13px] text-ink-soft">{listing.owner.agencyName}</p> : null}
            <p className="mt-1 text-[13px] text-ink-soft">
              {listing.publishedAt ? `Posted ${formatDate(listing.publishedAt)}` : `Created ${formatDate(listing.createdAt)}`}
            </p>

            <p className="mt-3 flex items-start gap-2 rounded-sm bg-brand-soft px-3 py-2 text-[13px] text-brand-dark">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden strokeWidth={1.75} />
              Every new listing is checked by a person before it goes live.
            </p>

            <h2 className="mt-4 text-base">Send an enquiry</h2>

            {sent ? (
              <p role="status" className="mt-2 rounded-sm border border-brand/30 bg-brand-soft px-3 py-2 text-sm text-brand-dark">
                Enquiry sent. The owner can now call you.
              </p>
            ) : null}

            {user ? (
              <form action={createEnquiryAction} className="mt-2 flex flex-col gap-3">
                <input type="hidden" name="listingId" value={listing.id} />
                <div className="flex flex-col gap-1">
                  <label htmlFor="enquiry-name" className="text-[13px] font-medium text-ink">
                    Your name
                  </label>
                  <input
                    id="enquiry-name"
                    name="name"
                    required
                    minLength={2}
                    defaultValue={user.name}
                    className="h-11 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[15px]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="enquiry-phone" className="text-[13px] font-medium text-ink">
                    Phone
                  </label>
                  <input
                    id="enquiry-phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    defaultValue={user.phone ?? ""}
                    placeholder="98765 43210"
                    className="h-11 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[15px]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="enquiry-message" className="text-[13px] font-medium text-ink">
                    Message
                  </label>
                  <textarea
                    id="enquiry-message"
                    name="message"
                    rows={3}
                    required
                    minLength={10}
                    maxLength={1000}
                    className="rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-[15px]"
                    placeholder="I would like to see this flat this week."
                  />
                </div>
                <Checkbox name="consent" label="The owner may call me about this home." required />
                <button
                  type="submit"
                  className="h-11 rounded-[var(--radius-sm)] border border-brand bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
                >
                  Send enquiry
                </button>
                <p className="text-[12px] text-ink-soft">Five enquiries a day per account. Your number is shown only to this owner.</p>
              </form>
            ) : (
              <div className="mt-2">
                <p className="text-sm text-ink-soft">Log in to write to the owner. We do not show phone numbers to guests.</p>
                <Link
                  href={`/login?next=/property/${listing.id}`}
                  className="mt-3 inline-flex h-10 items-center justify-center rounded-[var(--radius-sm)] border border-brand bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
                >
                  Log in to enquire
                </Link>
              </div>
            )}
          </section>

          <p className="flex items-center gap-2 px-1 text-[13px] text-ink-soft">
            <Phone className="size-4" aria-hidden strokeWidth={1.75} />
            We never show a phone number on a public page.
          </p>
        </aside>
      </div>

      {similarRows.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl">Similar homes in {listing.locality?.name}</h2>
            <Link
              href={`/search?type=${listing.transactionType === "RENT" ? "rent" : "buy"}&locality=${listing.locality?.slug}`}
              className="text-sm font-medium text-brand hover:underline"
            >
              See all
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {similarRows.map((row) => (
              <li key={row.id}>
                <ListingCard listing={row} href={`/property/${row.id}`} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Mobile: one clear action, always in reach. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 px-4 py-2 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">
            {listing.price === null ? "Price on request" : formatRupees(listing.price)}
            {listing.price !== null && listing.pricePeriod ? (
              <span className="ml-1 text-[12px] font-normal text-ink-soft">
                {pricePeriodLabel[listing.pricePeriod]}
              </span>
            ) : null}
          </p>
          <a
            href="#enquiry"
            className="flex h-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-brand bg-brand px-5 text-sm font-semibold text-white"
          >
            Send an enquiry
          </a>
        </div>
      </div>
    </div>
  );
}

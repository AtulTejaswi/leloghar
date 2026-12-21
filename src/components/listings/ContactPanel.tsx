import { Badge, ButtonLink, Icon, Notice } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { formatMedianResponse, type PosterTrust } from "@/server/listings/poster-trust";
import { EnquiryForm } from "./EnquiryForm";
import { PhoneReveal } from "./PhoneReveal";
import { ReportListing } from "./ReportListing";

/** Contact column: poster, phone reveal, enquiry form (or a clear login ask) and the report link. */
export function ContactPanel({
  listing,
  user,
  loginHref,
  trust = null,
}: {
  listing: {
    id: string;
    owner: { name: string; role: string; agencyName: string | null; reraNumber?: string | null } | null;
    publishedAt: Date | null;
    createdAt: Date;
  };
  user: { name: string; phone: string | null } | null;
  loginHref: string;
  trust?: PosterTrust | null;
}) {
  const isAgent = listing.owner?.role === "AGENT";

  return (
    <section className="rounded-[var(--radius-md)] border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone="brand">Posted by {isAgent ? "Agent" : "Owner"}</Badge>
        <p className="text-[13px] text-ink-soft">
          {listing.publishedAt ? `Posted ${formatDate(listing.publishedAt)}` : `Created ${formatDate(listing.createdAt)}`}
        </p>
      </div>

      <p className="mt-3 text-base font-medium text-ink">{listing.owner?.name ?? "Owner"}</p>
      {isAgent && listing.owner?.agencyName ? <p className="text-[13px] text-ink-soft">{listing.owner.agencyName}</p> : null}
      {isAgent && listing.owner?.reraNumber ? (
        <p className="mt-0.5 text-[12px] text-ink-faint">
          RERA (as supplied): {listing.owner.reraNumber}. Leloghar does not verify RERA registration.
        </p>
      ) : null}

      {trust && listing.owner ? (
        <div className="mt-3 rounded-[var(--radius-sm)] border border-line-soft bg-well p-3">
          <p className="text-[13px] font-medium text-ink">Poster record</p>
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
            <div>
              <dt className="text-ink-faint">Posting since</dt>
              <dd className="mt-0.5 font-medium text-ink">{formatDate(trust.memberSince)}</dd>
            </div>
            <div>
              <dt className="text-ink-faint">Active listings</dt>
              <dd className="num mt-0.5 font-medium text-ink">{trust.activeListings}</dd>
            </div>
            <div>
              <dt className="text-ink-faint">Phone on account</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {trust.phoneVerified ? "Phone verified" : "Not verified"}
              </dd>
            </div>
            <div>
              <dt className="text-ink-faint">Enquiry replies</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {trust.totalEnquiries === 0
                  ? "No enquiries yet"
                  : trust.respondedEnquiries === 0
                    ? `0 of ${trust.totalEnquiries} so far`
                    : `${Math.round((trust.responseRate ?? 0) * 100)}% (${trust.respondedEnquiries} of ${trust.totalEnquiries})`}
              </dd>
            </div>
            {trust.medianResponseHours !== null ? (
              <div className="col-span-2">
                <dt className="text-ink-faint">Median reply time</dt>
                <dd className="num mt-0.5 font-medium text-ink">
                  {formatMedianResponse(trust.medianResponseHours)} (from {trust.respondedEnquiries}{" "}
                  {trust.respondedEnquiries === 1 ? "reply" : "replies"})
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}

      <p className="mt-3 flex items-start gap-2 rounded-[var(--radius-sm)] bg-brand-soft px-3 py-2 text-[13px] text-brand-dark">
        <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
        Every new listing is reviewed by a person before it goes live. Only an in-person visit earns the
        &ldquo;Physically verified&rdquo; badge.
      </p>

      <h2 className="mt-4 text-heading">Send an enquiry</h2>

      {user ? (
        <div className="mt-2 flex flex-col gap-3">
          <PhoneReveal listingId={listing.id} />
          <EnquiryForm listingId={listing.id} defaultName={user.name} defaultPhone={user.phone ?? ""} />
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-3">
          <Notice tone="neutral">
            Log in to contact the owner. We ask you to log in to protect the poster from spam.
          </Notice>
          <ButtonLink href={loginHref} className="w-full">
            Log in to contact
          </ButtonLink>
        </div>
      )}

      <p className="mt-3 flex items-start gap-2 text-[12px] text-ink-soft">
        <Icon name="phone" size={16} className="mt-0.5 shrink-0" />
        Phone numbers show only after login, and each reveal is logged.
      </p>

      <div className="mt-3 border-t border-line-soft pt-3">
        <ReportListing listingId={listing.id} />
      </div>
    </section>
  );
}

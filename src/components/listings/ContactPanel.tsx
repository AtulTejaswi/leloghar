import { Badge, ButtonLink, Icon, Notice } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { EnquiryForm } from "./EnquiryForm";
import { PhoneReveal } from "./PhoneReveal";
import { ReportListing } from "./ReportListing";

/** Contact column: poster, phone reveal, enquiry form (or a clear login ask) and the report link. */
export function ContactPanel({
  listing,
  user,
  loginHref,
}: {
  listing: {
    id: string;
    owner: { name: string; role: string; agencyName: string | null } | null;
    publishedAt: Date | null;
    createdAt: Date;
  };
  user: { name: string; phone: string | null } | null;
  loginHref: string;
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

      <p className="mt-3 flex items-start gap-2 rounded-[var(--radius-sm)] bg-brand-soft px-3 py-2 text-[13px] text-brand-dark">
        <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
        Every new listing is checked by a person before it goes live.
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

import type { Metadata } from "next";
import Link from "next/link";
import type { ListingStatus } from "@prisma/client";
import { requireUser } from "@/server/auth/require";
import { listOwnerListings } from "@/server/listings/queries";
import { areaTypeLabel, areaUnitLabel, bhkLabel, statusLabel, statusTone } from "@/server/listings/labels";
import { formatDate, formatShortPrice } from "@/lib/format";
import {
  Badge,
  ButtonLink,
  EmptyState,
  Icon,
  Notice,
  PageHeader,
  Table,
  Tabs,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui";
import { PhotoPlaceholder } from "@/components/listings/PhotoPlaceholder";
import { VerificationRequestButton } from "@/components/listings/VerificationRequestButton";
import { activePhysicalVerification } from "@/server/listings/verification";
import { ListingActions } from "./listing-actions";
import { photoUrl } from "@/server/storage/images";

export const metadata: Metadata = { title: "My listings" };

const DAY_MS = 24 * 60 * 60 * 1000;

const TAB_STATUSES: ListingStatus[] = [
  "PUBLISHED",
  "PENDING_REVIEW",
  "NEEDS_CHANGES",
  "DRAFT",
  "PAUSED",
  "EXPIRED",
  "CLOSED",
  "REJECTED",
  "SUSPENDED",
];

const TAB_LABEL: Partial<Record<ListingStatus, string>> = {
  PUBLISHED: "Live",
  PENDING_REVIEW: "In review",
  NEEDS_CHANGES: "Needs changes",
};

function expiryText(status: ListingStatus, expiresAt: Date | null, now: Date): string {
  if (status === "PUBLISHED" && expiresAt) {
    const days = Math.ceil((expiresAt.getTime() - now.getTime()) / DAY_MS);
    if (days <= 0) return "Expires today";
    if (days === 1) return "1 day left";
    return `${days} days left`;
  }
  if (status === "PAUSED") return "Paused";
  if (status === "CLOSED") return "Closed";
  if (status === "EXPIRED") return "Expired";
  if (status === "DRAFT") return "Not submitted";
  return "—";
}

export default async function MyListingsPage({ searchParams }: PageProps<"/dashboard/listings">) {
  const user = await requireUser(["OWNER", "AGENT", "ADMIN"]);
  const listings = await listOwnerListings(user.id);
  const params = await searchParams;
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const minVisitDate = today.toISOString().slice(0, 10);
  const maxVisitDate = new Date(today.getTime() + 30 * DAY_MS).toISOString().slice(0, 10);
  const defaultVisitDate = new Date(today.getTime() + DAY_MS).toISOString().slice(0, 10);

  const statusParam = typeof params.status === "string" ? (params.status as ListingStatus) : null;
  const activeStatus = statusParam && TAB_STATUSES.includes(statusParam) ? statusParam : null;
  const visible = activeStatus ? listings.filter((listing) => listing.status === activeStatus) : listings;

  const counts = new Map<ListingStatus, number>();
  for (const listing of listings) counts.set(listing.status, (counts.get(listing.status) ?? 0) + 1);

  const tabs = [
    {
      href: "/dashboard/listings",
      label: "All",
      count: listings.length,
      active: activeStatus === null,
    },
    ...TAB_STATUSES.filter((status) => (counts.get(status) ?? 0) > 0).map((status) => ({
      href: `/dashboard/listings?status=${status}`,
      label: TAB_LABEL[status] ?? statusLabel[status],
      count: counts.get(status) ?? 0,
      active: activeStatus === status,
    })),
  ];

  function titleFor(listing: (typeof listings)[number]): string {
    return listing.title || `${listing.propertyType?.name ?? "Property"} in ${listing.locality?.name ?? "Pune"}`;
  }

  function priceFor(listing: (typeof listings)[number]): string {
    return listing.price ? formatShortPrice(listing.price, listing.pricePeriod) : "Price not set";
  }

  function factsFor(listing: (typeof listings)[number]): string {
    const area =
      listing.areaValue && listing.areaType && listing.areaUnit
        ? `${listing.areaValue.toLocaleString("en-IN")} ${areaUnitLabel[listing.areaUnit]} ${areaTypeLabel[
            listing.areaType
          ].toLowerCase()}`
        : null;
    return [bhkLabel(listing.bedrooms), area, listing.locality?.name].filter(Boolean).join(" · ");
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Owner area"
        title="My listings"
        description={
          listings.length === 0
            ? "Post a property and a person reviews it before it goes live."
            : `${listings.length} ${listings.length === 1 ? "listing" : "listings"}. Live ones appear in search.`
        }
        actions={
          <ButtonLink href="/dashboard/listings/new" size="sm">
            <Icon name="plus" size={16} />
            Post a property
          </ButtonLink>
        }
      />

      {params.submitted ? (
        <Notice tone="success">Listing sent for review. You get an email when a decision is made.</Notice>
      ) : null}
      {params.saved ? <Notice tone="neutral">Listing updated.</Notice> : null}
      {params.deleted ? <Notice tone="neutral">Draft deleted.</Notice> : null}
      {params.verify === "requested" ? (
        <Notice tone="success">
          Visit request sent. The team will contact you to confirm a time for the visit.
        </Notice>
      ) : null}
      {typeof params.verifyError === "string" ? (
        <Notice tone="danger">{params.verifyError.slice(0, 300)}</Notice>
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
        <>
          <Tabs items={tabs} label="Filter listings by status" />

          {visible.length === 0 ? (
            <EmptyState
              title="No listings in this tab"
              description="Choose All to see your other listings."
              action={
                <Link href="/dashboard/listings" className="text-sm font-medium text-brand hover:underline">
                  Show all listings
                </Link>
              }
            />
          ) : (
            <>
              {/* Desktop: one dense table. */}
              <div className="hidden lg:block">
                <Table>
                  <THead>
                    <TR>
                      <TH>Home</TH>
                      <TH>Price</TH>
                      <TH>Status</TH>
                      <TH>Expires</TH>
                      <TH className="text-right">
                        <span className="sr-only">Actions</span>
                      </TH>
                    </TR>
                  </THead>
                  <TBody>
                    {visible.map((listing) => {
                      const cover = listing.photos[0];
                      const title = titleFor(listing);
                      const physical = activePhysicalVerification(listing.verifications, now, listing.status);
                      const latestRequest = listing.verificationRequests[0] ?? null;
                      const canRequestVisit =
                        listing.status === "PUBLISHED" &&
                        !physical &&
                        latestRequest?.status !== "REQUESTED";
                      return (
                        <TR key={listing.id}>
                          <TD className="w-[44%]">
                            <div className="flex items-start gap-3">
                              <div className="h-14 w-20 shrink-0 overflow-hidden rounded-[var(--radius-sm)] border border-line">
                                {cover ? (
                                  // eslint-disable-next-line @next/next/no-img-element -- our own image service
                                  <img
                                    src={photoUrl(cover.storageKey, "thumb")}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <PhotoPlaceholder className="h-full w-full" label="No photo" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <Link
                                  href={`/dashboard/listings/${listing.id}/edit`}
                                  className="font-medium text-ink hover:text-brand"
                                >
                                  {title}
                                </Link>
                                <p className="mt-0.5 text-[13px] text-ink-soft">{factsFor(listing)}</p>
                                <p className="mt-0.5 text-[12px] text-ink-faint">
                                  Updated {formatDate(listing.updatedAt)}
                                </p>
                                {physical ? (
                                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-soft">
                                    <Badge tone="success">Physically verified</Badge>
                                    <span>on {formatDate(physical.verifiedAt)}</span>
                                  </p>
                                ) : null}
                                {latestRequest?.status === "REQUESTED" ? (
                                  <p className="mt-1 text-[12px] text-ink-soft">
                                    Verification visit requested for {formatDate(latestRequest.preferredDate)}
                                  </p>
                                ) : null}
                                {latestRequest?.status === "DECLINED" && !physical ? (
                                  <p className="mt-1 text-[12px] text-ink-soft">
                                    Visit request declined. You can ask for another date.
                                  </p>
                                ) : null}
                                {canRequestVisit ? (
                                  <div className="mt-2">
                                    <VerificationRequestButton
                                      listingId={listing.id}
                                      minDate={minVisitDate}
                                      maxDate={maxVisitDate}
                                      defaultDate={defaultVisitDate}
                                    />
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </TD>
                          <TD className="num whitespace-nowrap font-medium">{priceFor(listing)}</TD>
                          <TD>
                            <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
                          </TD>
                          <TD className="num whitespace-nowrap text-[13px] text-ink-soft">
                            {expiryText(listing.status, listing.expiresAt, now)}
                          </TD>
                          <TD className="text-right">
                            <ListingActions listingId={listing.id} status={listing.status} title={title} />
                          </TD>
                        </TR>
                      );
                    })}
                  </TBody>
                </Table>
              </div>

              {/* Phone: stacked cards with the same actions. */}
              <ul className="flex flex-col gap-3 lg:hidden">
                {visible.map((listing) => {
                  const cover = listing.photos[0];
                  const title = titleFor(listing);
                  const physical = activePhysicalVerification(listing.verifications, now, listing.status);
                  const latestRequest = listing.verificationRequests[0] ?? null;
                  const canRequestVisit =
                    listing.status === "PUBLISHED" &&
                    !physical &&
                    latestRequest?.status !== "REQUESTED";
                  return (
                    <li
                      key={listing.id}
                      className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-[var(--shadow-card)]"
                    >
                      <div className="flex flex-col gap-3 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
                          <ListingActions listingId={listing.id} status={listing.status} title={title} />
                        </div>
                        <div className="flex gap-3">
                          <div className="h-20 w-28 shrink-0 overflow-hidden rounded-[var(--radius-sm)] border border-line">
                            {cover ? (
                              // eslint-disable-next-line @next/next/no-img-element -- our own image service
                              <img
                                src={photoUrl(cover.storageKey, "thumb")}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <PhotoPlaceholder className="h-full w-full" label="No photo" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/dashboard/listings/${listing.id}/edit`}
                              className="font-display text-lg leading-snug text-ink hover:text-brand"
                            >
                              {title}
                            </Link>
                            <p className="num mt-0.5 text-[15px] font-semibold text-ink">{priceFor(listing)}</p>
                            <p className="mt-0.5 text-[13px] text-ink-soft">{factsFor(listing)}</p>
                          </div>
                        </div>
                        {physical ? (
                          <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-ink-soft">
                            <Badge tone="success">Physically verified</Badge>
                            <span>on {formatDate(physical.verifiedAt)}</span>
                          </p>
                        ) : null}
                        {latestRequest?.status === "REQUESTED" ? (
                          <p className="text-[12px] text-ink-soft">
                            Verification visit requested for {formatDate(latestRequest.preferredDate)}
                          </p>
                        ) : null}
                        {latestRequest?.status === "DECLINED" && !physical ? (
                          <p className="text-[12px] text-ink-soft">
                            Visit request declined. You can ask for another date.
                          </p>
                        ) : null}
                        {canRequestVisit ? (
                          <VerificationRequestButton
                            listingId={listing.id}
                            minDate={minVisitDate}
                            maxDate={maxVisitDate}
                            defaultDate={defaultVisitDate}
                          />
                        ) : null}
                        <p className="num text-[12px] text-ink-faint">
                          {expiryText(listing.status, listing.expiresAt, now)} · Updated{" "}
                          {formatDate(listing.updatedAt)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

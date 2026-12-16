import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/require";
import { getAdminListing } from "@/server/admin/queries";
import { findPossibleDuplicates } from "@/server/admin/duplicates";
import { moderationReasons, reportReasonLabel } from "@/server/admin/reasons";
import { statusLabel, statusTone } from "@/server/listings/labels";
import { ListingDetail } from "@/components/listings/ListingDetail";
import { Badge, Button, Input, Select, PageHeader } from "@/components/ui";
import { formatDate, formatRupees } from "@/lib/format";
import {
  decideListingAction,
  restoreListingAction,
  setUserStatusAction,
  suspendListingAction,
} from "@/app/admin/actions";

export const metadata: Metadata = { title: "Review a listing" };

const reasonOptions = moderationReasons.map((reason) => ({ value: reason.code, label: reason.label }));

export default async function AdminListingPage({ params, searchParams }: PageProps<"/admin/listings/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;

  const listing = await getAdminListing(id);
  if (!listing) notFound();

  const duplicates = await findPossibleDuplicates({
    id: listing.id,
    ownerId: listing.ownerId,
    localityId: listing.localityId,
    price: listing.price,
    areaValue: listing.areaValue,
  });

  const error = typeof query.err === "string" ? query.err : null;
  const ok = Boolean(query.ok);
  const canDecide = listing.status === "PENDING_REVIEW";
  const canSuspend = ["PUBLISHED", "PAUSED", "PENDING_REVIEW"].includes(listing.status);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/admin/listings" className="text-sm text-brand hover:underline">
          ← Back to the queue
        </Link>
        <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
      </div>

      <PageHeader
        bordered={false}
        title={listing.title || "Untitled listing"}
        description={listing.owner?.name ? `Posted by ${listing.owner.name}` : undefined}
      />

      {error ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {ok ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Saved. The action is in the audit log.
        </p>
      ) : null}

      <section className="rounded-md border border-line bg-surface p-3 text-sm">
        <h2 className="text-base font-medium">Owner</h2>
        <p className="mt-1 text-ink">
          {listing.owner?.name} · {listing.owner?.role.toLowerCase()}
          {listing.owner?.agencyName ? ` · ${listing.owner.agencyName}` : ""}
        </p>
        <p className="text-ink-soft">
          {[listing.owner?.email, listing.owner?.phone].filter(Boolean).join(" · ") || "No contact"}
        </p>
        <p className="text-[13px] text-ink-faint">
          Account since {listing.owner ? formatDate(listing.owner.createdAt) : "unknown"} ·{" "}
          {listing.owner?.status.toLowerCase()}
        </p>
        {listing.owner && listing.owner.status === "ACTIVE" ? (
          <form action={setUserStatusAction} className="mt-2 flex flex-wrap items-end gap-2">
            <input type="hidden" name="userId" value={listing.owner.id} />
            <input type="hidden" name="suspend" value="1" />
            <input type="hidden" name="returnQuery" value="" />
            <input
              name="reasonText"
              required
              minLength={3}
              placeholder="Why suspend this owner?"
              className="h-8 min-w-48 flex-1 rounded-sm border border-line bg-surface px-2 text-sm"
            />
            <button type="submit" className="rounded-sm border border-danger px-2.5 py-1 text-sm text-danger hover:bg-danger hover:text-white">
              Suspend owner
            </button>
          </form>
        ) : null}
      </section>

      {duplicates.length > 0 ? (
        <section className="rounded-md border border-warn-border bg-warn-soft p-3 text-sm">
          <h2 className="font-medium text-warn">Possible duplicate</h2>
          <p className="mt-1 text-ink-soft">
            The same owner already has a listing in this locality with a similar value. This is a hint only.
          </p>
          <ul className="mt-2 flex flex-col gap-1">
            {duplicates.map((match) => (
              <li key={match.id}>
                <Link href={`/admin/listings/${match.id}`} className="text-brand hover:underline">
                  {match.title || "Untitled listing"}
                </Link>{" "}
                <span className="text-ink-soft">
                  ({match.why}; {match.price ? formatRupees(match.price) : "no price"}; {statusLabel[match.status]})
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ListingDetail listing={listing} />

      {canDecide ? (
        <section className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
          <h2 className="text-lg">Decision</h2>
          <form action={decideListingAction} className="flex flex-col gap-3">
            <input type="hidden" name="listingId" value={listing.id} />
            <Select
              label="Reason (needed for changes or a rejection)"
              name="reasonCode"
              options={reasonOptions}
              placeholder="Choose a reason"
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reasonText" className="text-sm font-medium text-ink">
                Note to the owner
              </label>
              <textarea
                id="reasonText"
                name="reasonText"
                rows={3}
                maxLength={600}
                className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-[15px] text-ink"
                placeholder="Short and plain. The owner sees this."
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" name="decision" value="approve" size="sm">
                Approve and publish
              </Button>
              <Button type="submit" name="decision" value="changes" variant="secondary" size="sm">
                Ask for changes
              </Button>
              <Button type="submit" name="decision" value="reject" variant="danger" size="sm">
                Reject
              </Button>
            </div>
            <p className="text-[13px] text-ink-soft">
              Approve publishes the listing for 60 days. Changes and reject need a reason, and the server
              refuses them without one.
            </p>
          </form>
        </section>
      ) : null}

      {canSuspend ? (
        <section className="flex flex-col gap-2 rounded-md border border-line bg-surface p-4">
          <h2 className="text-lg">Suspend</h2>
          <p className="text-sm text-ink-soft">
            Hides the listing from the public pages and takes it out of the owner&apos;s hands. A reason is required.
          </p>
          <form action={suspendListingAction} className="flex flex-col gap-3">
            <input type="hidden" name="listingId" value={listing.id} />
            <Select label="Reason" name="reasonCode" options={reasonOptions} placeholder="Choose a reason" />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="suspendReason" className="text-sm font-medium text-ink">
                Note to the owner
              </label>
              <textarea
                id="suspendReason"
                name="reasonText"
                rows={2}
                maxLength={600}
                className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-[15px] text-ink"
              />
            </div>
            <div>
              <Button type="submit" variant="danger" size="sm">
                Suspend listing
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      {listing.status === "SUSPENDED" ? (
        <section className="flex flex-col gap-2 rounded-md border border-line bg-surface p-4">
          <h2 className="text-lg">Restore</h2>
          <form action={restoreListingAction} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <input type="hidden" name="listingId" value={listing.id} />
            <Input label="Note (optional)" name="reasonText" />
            <Button type="submit" size="sm">
              Publish again
            </Button>
          </form>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">History</h2>
        {listing.statusHistory.length === 0 ? (
          <p className="text-sm text-ink-soft">No status change yet.</p>
        ) : (
          <ol className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface text-sm">
            {listing.statusHistory.map((row) => (
              <li key={row.id} className="px-3 py-2">
                <p className="text-ink">
                  {row.fromStatus ? `${statusLabel[row.fromStatus]} → ` : ""}
                  <span className="font-medium">{statusLabel[row.toStatus]}</span>{" "}
                  <span className="text-ink-faint">· {formatDate(row.createdAt)}</span>
                </p>
                <p className="text-[13px] text-ink-soft">
                  {row.actorRole.toLowerCase()}
                  {row.actor ? ` (${row.actor.name})` : ""}
                  {row.reason ? ` · ${row.reason}` : ""}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Reports on this listing</h2>
        {listing.reports.length === 0 ? (
          <p className="text-sm text-ink-soft">No user report.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface text-sm">
            {listing.reports.map((report) => (
              <li key={report.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <div>
                  <p className="text-ink">
                    {reportReasonLabel[report.reason]} · <span className="text-ink-soft">{report.status}</span>
                  </p>
                  <p className="text-[13px] text-ink-soft">
                    {report.reporter?.name ?? "Closed account"} · {formatDate(report.createdAt)}
                  </p>
                </div>
                <Link href={`/admin/reports/${report.id}`} className="text-sm text-brand hover:underline">
                  Open report
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

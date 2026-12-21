import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/require";
import { getAdminListing } from "@/server/admin/queries";
import { findDuplicatePhotoMatches, findPossibleDuplicates } from "@/server/admin/duplicates";
import { moderationReasons, reportReasonLabel } from "@/server/admin/reasons";
import { statusLabel, statusTone } from "@/server/listings/labels";
import { flagDescription } from "@/server/listings/moderation";
import { activePhysicalVerification } from "@/server/listings/verification";
import { ListingDetail } from "@/components/listings/ListingDetail";
import { Badge, Button, Input, Select, PageHeader } from "@/components/ui";
import { formatDate, formatRupees } from "@/lib/format";
import {
  completeVerificationAction,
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
  const duplicatePhotos = await findDuplicatePhotoMatches({
    id: listing.id,
    photos: listing.photos,
  });
  const descriptionFlags = flagDescription(listing.description);
  const activeVerification = activePhysicalVerification(listing.verifications, undefined, listing.status);
  const openVisitRequest = listing.verificationRequests.find((request) => request.status === "REQUESTED") ?? null;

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

      {descriptionFlags.length > 0 ? (
        <section className="rounded-md border border-warn-border bg-warn-soft p-3 text-sm">
          <h2 className="font-medium text-warn">Contact details in the description</h2>
          <p className="mt-1 text-ink-soft">
            These look like a phone number, email or link. Listings should use the platform enquiry flow, so
            ask the owner to edit or decide whether to approve. This is a text hint, not a final finding.
          </p>
          <ul className="mt-2 flex flex-col gap-1">
            {descriptionFlags.slice(0, 8).map((flag) => (
              <li key={`${flag.type}:${flag.value}`}>
                <span className="font-medium text-ink">{flag.label}:</span>{" "}
                <code className="rounded-sm bg-surface px-1.5 py-0.5 text-[13px] text-ink">{flag.value}</code>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {duplicatePhotos.length > 0 ? (
        <section className="rounded-md border border-warn-border bg-warn-soft p-3 text-sm">
          <h2 className="font-medium text-warn">Possible duplicate photos</h2>
          <p className="mt-1 text-ink-soft">
            These listings have a photo with a similar visual fingerprint. This is a hint only; shared project
            photos can be legitimate.
          </p>
          <ul className="mt-2 flex flex-col gap-1">
            {duplicatePhotos.map((match) => (
              <li key={`${match.listingId}:${match.photoId}`}>
                <Link href={`/admin/listings/${match.listingId}`} className="text-brand hover:underline">
                  {match.title || "Untitled listing"}
                </Link>{" "}
                <span className="text-ink-soft">
                  ({statusLabel[match.status]}; visual distance {match.distance} of 64)
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-md border border-line bg-surface p-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-medium">Physical verification</h2>
          <Link href="/admin/verifications" className="text-brand hover:underline">
            Visit queue
          </Link>
        </div>
        {activeVerification ? (
          <p className="mt-1 text-ink">
            <Badge tone="success">Physically verified</Badge> on {formatDate(activeVerification.verifiedAt)}
            {activeVerification.expiresAt
              ? ` · valid until ${formatDate(activeVerification.expiresAt)}`
              : ""}
          </p>
        ) : (
          <p className="mt-1 text-ink-soft">
            {listing.status === "PUBLISHED"
              ? "No active physical verification for this live listing."
              : "Only a live listing shows the Physically verified badge."}
          </p>
        )}
        {listing.verificationRequests.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-1">
            {listing.verificationRequests.slice(0, 5).map((request) => (
              <li key={request.id} className="text-ink-soft">
                Visit request: {request.status.toLowerCase()} · preferred {formatDate(request.preferredDate)} ·{" "}
                {request.slot.toLowerCase()} · by {request.requestedBy.name}
                {request.adminNote ? ` · note: ${request.adminNote}` : ""}
              </li>
            ))}
          </ul>
        ) : null}
        {listing.verifications.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-1 border-t border-line-soft pt-2">
            {listing.verifications.slice(0, 5).map((verification) => (
              <li key={verification.id} className="text-[13px] text-ink-soft">
                {verification.level.toLowerCase()} recorded {formatDate(verification.verifiedAt)}
                {verification.expiresAt ? `, expires ${formatDate(verification.expiresAt)}` : ""}
                {verification.verifiedBy ? ` by ${verification.verifiedBy.name}` : ""}
                {verification.visitNotes ? ` · private notes: ${verification.visitNotes}` : ""}
                {verification.evidence
                  ? ` · evidence keys: ${JSON.stringify(verification.evidence)}`
                  : ""}
              </li>
            ))}
          </ul>
        ) : null}

        {listing.status === "PUBLISHED" && !activeVerification && !openVisitRequest ? (
          <form action={completeVerificationAction} className="mt-3 flex flex-col gap-3 rounded-sm border border-line-soft p-3">
            <input type="hidden" name="listingId" value={listing.id} />
            <h3 className="font-medium text-ink">Record an in-person visit</h3>
            <Input label="Visit date" name="verifiedDate" type="date" required />
            <label className="flex flex-col gap-1 text-sm text-ink">
              Visit notes (private)
              <textarea
                name="visitNotes"
                rows={2}
                maxLength={4000}
                className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-[15px] text-ink"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-ink">
              Private evidence keys (one per line or comma separated)
              <textarea
                name="evidenceKeys"
                rows={2}
                maxLength={2000}
                className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-[15px] text-ink"
              />
            </label>
            <div>
              <Button type="submit" size="sm">
                Mark physically verified
              </Button>
            </div>
          </form>
        ) : null}
        {openVisitRequest ? (
          <p className="mt-2 text-[13px] text-ink-soft">
            An open visit request is waiting.{" "}
            <Link href="/admin/verifications" className="text-brand hover:underline">
              Complete or decline it from the visit queue
            </Link>
            .
          </p>
        ) : null}
      </section>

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

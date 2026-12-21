import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/require";
import { activePhysicalVerifications, verificationRequestQueue } from "@/server/admin/queries";
import { Button, EmptyState, Input, Notice, PageHeader, Textarea } from "@/components/ui";
import { formatDate } from "@/lib/format";
import {
  completeVerificationAction,
  declineVerificationRequestAction,
  revokeVerificationAction,
} from "@/app/admin/actions";

export const metadata: Metadata = { title: "Verification visits" };

const SLOT_LABEL: Record<string, string> = {
  MORNING: "Morning (10 am – 1 pm)",
  AFTERNOON: "Afternoon (1 pm – 4 pm)",
  EVENING: "Evening (4 pm – 7 pm)",
};

export default async function VerificationVisitsPage({
  searchParams,
}: PageProps<"/admin/verifications">) {
  await requireAdmin();
  const params = await searchParams;
  const [requests, active] = await Promise.all([
    verificationRequestQueue(),
    activePhysicalVerifications(),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        bordered={false}
        title="Verification visits"
        description="Record in-person visits. A physical visit earns the Physically verified badge for 6 months; any material edit removes it automatically."
      />

      {params.ok ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Saved. The decision is in the audit log.
        </p>
      ) : null}
      {typeof params.err === "string" ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {params.err}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg">Visit requests waiting</h2>
        {requests.length === 0 ? (
          <EmptyState
            title="No visit requests waiting"
            description="Owners can ask for a free visit from their dashboard. Requests appear here with the preferred date and slot."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {requests.map((request) => (
              <li key={request.id} className="rounded-md border border-line bg-surface p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link
                    href={`/admin/listings/${request.listing.id}`}
                    className="font-medium text-ink hover:text-brand"
                  >
                    {request.listing.title || "Untitled listing"}
                  </Link>
                  <span className="text-[13px] text-ink-soft">
                    Preferred {formatDate(request.preferredDate)} · {SLOT_LABEL[request.slot] ?? request.slot}
                  </span>
                </div>
                <p className="mt-1 text-[13px] text-ink-soft">
                  {request.listing.locality?.name ? `${request.listing.locality.name} · ` : ""}
                  Listing status: {request.listing.status} · requested {formatDate(request.createdAt)}
                </p>
                <p className="mt-1 text-[13px] text-ink-soft">
                  Owner: {request.requestedBy.name} · {request.requestedBy.email ?? "no email"} ·{" "}
                  {request.requestedBy.phone ?? "no phone"}
                </p>

                <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                  <form action={completeVerificationAction} className="flex flex-col gap-3 rounded-sm border border-line-soft p-3">
                    <h3 className="text-sm font-medium text-ink">Record the visit</h3>
                    <input type="hidden" name="listingId" value={request.listing.id} />
                    <input type="hidden" name="requestId" value={request.id} />
                    <Input
                      label="Visit date"
                      name="verifiedDate"
                      type="date"
                      required
                      defaultValue={request.preferredDate.toISOString().slice(0, 10)}
                    />
                    <Textarea
                      label="Visit notes (private, optional)"
                      name="visitNotes"
                      rows={3}
                      maxLength={4000}
                      hint="What you saw on site. Only the review team can read this."
                    />
                    <Textarea
                      label="Private evidence keys (optional)"
                      name="evidenceKeys"
                      rows={2}
                      maxLength={2000}
                      hint="Storage keys for visit photos or documents, one per line or comma separated. Never shown publicly."
                    />
                    <div>
                      <Button type="submit" size="sm">
                        Mark physically verified
                      </Button>
                    </div>
                  </form>

                  <form action={declineVerificationRequestAction} className="flex flex-col gap-3 rounded-sm border border-line-soft p-3">
                    <h3 className="text-sm font-medium text-ink">Decline this request</h3>
                    <input type="hidden" name="requestId" value={request.id} />
                    <Input
                      label="Note for the record (optional)"
                      name="note"
                      maxLength={1000}
                      placeholder="e.g. Owner asked to reschedule"
                    />
                    <div>
                      <Button type="submit" size="sm" variant="danger">
                        Decline request
                      </Button>
                    </div>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg">Active physical verifications</h2>
        {active.length === 0 ? (
          <Notice tone="neutral">No active physical verifications yet.</Notice>
        ) : (
          <ul className="flex flex-col gap-2">
            {active.map((verification) => (
              <li
                key={verification.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-line bg-surface px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <Link
                    href={`/admin/listings/${verification.listingId}`}
                    className="font-medium text-ink hover:text-brand"
                  >
                    {verification.listing.title || "Untitled listing"}
                  </Link>
                  <p className="text-[13px] text-ink-soft">
                    Visited {formatDate(verification.verifiedAt)} · valid until{" "}
                    {verification.expiresAt ? formatDate(verification.expiresAt) : "—"}
                    {verification.listing.status !== "PUBLISHED" ? ` · listing is ${verification.listing.status}` : ""}
                    {verification.verifiedBy ? ` · recorded by ${verification.verifiedBy.name}` : ""}
                  </p>
                </div>
                <form action={revokeVerificationAction}>
                  <input type="hidden" name="verificationId" value={verification.id} />
                  <Button type="submit" size="sm" variant="secondary">
                    Remove badge
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

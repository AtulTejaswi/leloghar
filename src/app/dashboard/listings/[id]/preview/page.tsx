import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { getOwnedListing } from "@/server/listings/queries";
import { statusLabel } from "@/server/listings/labels";
import { ListingDetail } from "@/components/listings/ListingDetail";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Preview listing" };

/** Renders through the same component the public page uses, so nothing surprises you later. */
export default async function PreviewListingPage({ params }: PageProps<"/dashboard/listings/[id]/preview">) {
  const user = await requireUser();
  const { id } = await params;

  const listing = await getOwnedListing(id, user.id);
  if (!listing) notFound();

  // The short version of the history: what happened, and what the reviewer said.
  const history = await db.listingStatusHistory.findMany({
    where: { listingId: listing.id },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  const needsAction = listing.status === "NEEDS_CHANGES" || listing.status === "REJECTED";
  const reviewNote = needsAction ? history.find((row) => row.reason)?.reason ?? null : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-sm border border-warn-border bg-warn-soft px-3 py-2 text-sm text-warn">
        Preview. Only you can open this page, and the listing is {statusLabel[listing.status].toLowerCase()}.{" "}
        <Link href={`/dashboard/listings/${listing.id}/edit`} className="font-medium underline">
          Back to the form
        </Link>
      </div>

      {needsAction ? (
        <div className="rounded-sm border border-danger-border bg-danger-soft px-3 py-2 text-sm text-ink">
          <p className="font-medium text-danger">
            {listing.status === "REJECTED" ? "This listing was not accepted." : "The review team asked for a change."}
          </p>
          <p className="mt-1">{reviewNote ?? "Open the form, make the change and submit again."}</p>
        </div>
      ) : null}

      <ListingDetail listing={listing} />

      {history.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg">What happened to this listing</h2>
          <ol className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface text-sm">
            {history.map((row) => (
              <li key={row.id} className="px-3 py-2">
                <p className="text-ink">
                  {row.fromStatus ? `${statusLabel[row.fromStatus]} → ` : ""}
                  <span className="font-medium">{statusLabel[row.toStatus]}</span>{" "}
                  <span className="text-ink-faint">· {formatDate(row.createdAt)}</span>
                </p>
                {row.reason ? <p className="text-[13px] text-ink-soft">{row.reason}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}

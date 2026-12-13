import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { Badge, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Enquiries" };

const toneFor = (status: string) =>
  status === "New" ? "brand" : status === "Contacted" ? "warn" : status === "Visit planned" ? "warn" : "neutral";

/** The provider inbox (LEAD-03). Every enquiry for this owner's listings. */
export default async function LeadsPage() {
  const user = await requireUser();

  const enquiries = await db.enquiry.findMany({
    where: { providerId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      listing: { select: { id: true, title: true } },
      leadNotes: { orderBy: { createdAt: "desc" }, take: 1, select: { note: true } },
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl">Enquiries</h2>
        <p className="mt-1 text-sm text-ink-soft">People who wrote about your listings. Newest first.</p>
      </div>

      {enquiries.length === 0 ? (
        <EmptyState
          title="No enquiries yet"
          description="When someone sends an enquiry on your listing, it appears here with their phone number."
          action={
            <Link href="/dashboard/listings" className="text-sm font-medium text-brand hover:underline">
              See your listings
            </Link>
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {enquiries.map((enquiry) => (
            <li key={enquiry.id} className="rounded-md border border-line bg-surface p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-medium">
                  {enquiry.name} · {enquiry.listing?.title ?? "listing"}
                </p>
                <Badge tone={toneFor(enquiry.status)}>{enquiry.status}</Badge>
              </div>
              <p className="mt-1 text-sm text-ink-soft">
                {enquiry.phone} · {formatDate(enquiry.createdAt)}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer text-[13px] font-medium text-brand">Read the message</summary>
                <p className="mt-2 whitespace-pre-line text-sm text-ink">{enquiry.message}</p>
                {enquiry.leadNotes[0] ? (
                  <p className="mt-2 text-[13px] text-ink-soft">Your note: {enquiry.leadNotes[0].note}</p>
                ) : null}
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

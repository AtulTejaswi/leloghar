import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { photoUrl } from "@/server/storage/images";
import { leadStatusLabel, leadTone } from "@/server/leads";

export const metadata: Metadata = { title: "Enquiries sent" };

const toneFor = (status: string) => leadTone(status);

/** What this seeker has asked about. One list, newest first. */
export default async function EnquiriesPage() {
  const user = await requireUser();

  const enquiries = await db.enquiry.findMany({
    where: { seekerId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          photos: { where: { kind: "PHOTO" }, orderBy: { sortOrder: "asc" }, take: 1, select: { storageKey: true } },
          locality: { select: { name: true } },
        },
      },
      provider: { select: { name: true, agencyName: true } },
    },
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        bordered={false}
        title="Enquiries sent"
        description="Homes you asked about. The owner replies by phone."
      />

      {enquiries.length === 0 ? (
        <EmptyState
          title="No enquiries yet"
          description="Open a home you like and write to the owner. Your message appears here."
          action={
            <ButtonLink href="/search?type=buy" variant="secondary">
              Search homes
            </ButtonLink>
          }
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
          {enquiries.map((enquiry) => {
            const photo = enquiry.listing?.photos[0];
            return (
              <li key={enquiry.id} className="flex gap-3 p-3 sm:p-4">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- our own image service
                  <img
                    src={photoUrl(photo.storageKey, "thumb")}
                    alt=""
                    width={96}
                    height={72}
                    className="h-16 w-24 shrink-0 rounded-[var(--radius-sm)] border border-line object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="h-16 w-24 shrink-0 rounded-[var(--radius-sm)] bg-well" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link
                      href={`/property/${enquiry.listing?.id}`}
                      className="truncate text-sm font-medium hover:text-brand"
                    >
                      {enquiry.listing?.title ?? "Listing removed"}
                    </Link>
                    <Badge tone={toneFor(enquiry.status)}>{leadStatusLabel[enquiry.status]}</Badge>
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-ink-soft">
                    <span className="num">{formatDate(enquiry.createdAt)}</span>
                    {enquiry.provider?.name ? <span aria-hidden>·</span> : null}
                    {enquiry.provider?.name || enquiry.provider?.agencyName ? (
                      <span>
                        {[enquiry.provider?.name, enquiry.provider?.agencyName].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-ink">{enquiry.message}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

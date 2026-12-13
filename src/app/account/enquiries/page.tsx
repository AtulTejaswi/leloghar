import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { Badge, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { photoUrl } from "@/server/storage/images";

export const metadata: Metadata = { title: "My enquiries" };

const toneFor = (status: string) =>
  status === "New" ? "brand" : status === "Contacted" ? "warn" : status === "Visit planned" ? "warn" : "neutral";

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
          photos: { orderBy: { sortOrder: "asc" }, take: 1, select: { storageKey: true } },
          locality: { select: { name: true } },
        },
      },
      provider: { select: { name: true, agencyName: true } },
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl">My enquiries</h2>
        <p className="mt-1 text-sm text-ink-soft">Homes you asked about. The owner replies by phone.</p>
      </div>

      {enquiries.length === 0 ? (
        <EmptyState
          title="No enquiries yet"
          description="Open a home you like and write to the owner. Your message appears here."
          action={
            <Link href="/search?type=buy" className="text-sm font-medium text-brand hover:underline">
              Search homes
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line bg-surface">
          {enquiries.map((enquiry) => {
            const photo = enquiry.listing?.photos[0];
            return (
              <li key={enquiry.id} className="flex gap-3 p-3">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- our own image service
                  <img
                    src={photoUrl(photo.storageKey, "thumb")}
                    alt=""
                    width={96}
                    height={72}
                    className="h-16 w-24 shrink-0 rounded-sm border border-line object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="h-16 w-24 shrink-0 rounded-sm bg-line-soft" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link href={`/property/${enquiry.listing?.id}`} className="truncate text-sm font-medium hover:text-brand">
                      {enquiry.listing?.title ?? "Listing removed"}
                    </Link>
                    <Badge tone={toneFor(enquiry.status)}>{enquiry.status}</Badge>
                  </div>
                  <p className="text-[13px] text-ink-soft">
                    {[enquiry.provider?.name, enquiry.provider?.agencyName, formatDate(enquiry.createdAt)]
                      .filter(Boolean)
                      .join(" · ")}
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

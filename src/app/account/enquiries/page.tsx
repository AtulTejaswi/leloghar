import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { Enquiry, User } from "@prisma/client";
import { auth } from "@/server/auth";

export const metadata = {
  title: "My Enquiries - Leloghar",
};

export default async function EnquiriesPage() {
  const session = await auth();

  if (!session?.user?.id) {
    notFound();
  }

  const userId = session.user.id;
  const role = session.user.role;

  // Only show enquiries for seekers
  if (role !== "SEEKER") {
    notFound();
  }

  // Get all enquiries sent by this seeker
  const enquiries = await db.enquiry.findMany({
    where: {
      seekerId: userId,
    },
    include: {
      listing: {
        include: {
          photos: { orderBy: { sortOrder: "asc" }, take: 1 },
          locality: true,
        },
      },
      provider: {
        select: {
          id: true,
          name: true,
          role: true,
          agencyName: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Enquiries</h1>

      {enquiries.length === 0 && (
        <p className="text-ink-soft">
          No enquiries yet. Start by sending an enquiry on a property you're interested in.
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border border-line rounded-md">
          <thead>
            <tr className="border-b border-line text-left text-sm text-ink">
              <th className="p-3">Listing</th>
              <th className="p-3">Provider</th>
              <th className="p-3">Sent</th>
              <th className="p-3">Status</th>
              <th className="p-3">Message</th>
            </tr>
          </thead>
          <tbody>
            {enquiries.map((enquiry) => {
              const listing = enquiry.listing;
              const firstPhoto = listing?.photos?.[0];
              const provider = enquiry.provider;
              return (
                <tr key={enquiry.id} className="text-sm text-ink">
                  <td className="p-3">
                    {listing?.title || "Unknown listing"}
                    {firstPhoto && (
                      <div className="mt-1">
                        <img
                          src={photoUrl(firstPhoto.storageKey, "thumbnail")}
                          alt={listing?.title || ""}
                          width={40}
                          height={30}
                          className="rounded-sm object-cover"
                        />
                      </div>
                    )}
                  </td>
                  <td className="p-3">
                    {provider?.name || "Unknown provider"}
                    {provider?.agencyName && (
                      <div className="mt-1 text-[12px] text-ink-soft">
                        {provider.agencyName}
                      </div>
                    )}
                  </td>
                  <td className="p-3">
                    <span className="text-[12px] text-ink-soft">
                      {new Date(enquiry.createdAt).toLocaleDateString()}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className={cn(
                      "px-2 py-0.5 rounded",
                      "bg-surface text-[12px]",
                      enquiry.status === "New" && "bg-brand-soft text-brand-dark",
                      enquiry.status === "Contacted" && "bg-primary-soft text-primary-dark",
                      enquiry.status === "Visit planned" && "bg-success-soft text-success-dark",
                      enquiry.status === "Closed" && "bg-muted-soft text-muted-0"
                    )}>
                      {enquiry.status}
                    </span>
                  </td>
                  <td className="p-3">
                    <p className="font-medium text-ink">{enquiry.name}</p>
                    <p className="text-[12px] text-ink-soft">
                      {enquiry.listing?.title || "—"}
                    </p>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
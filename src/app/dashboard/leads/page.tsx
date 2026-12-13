import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cn } from "@/lib/utils";
import { db } from "@/server/db";
import { Enquiry, LeadNote, User } from "@prisma/client";
import { auth } from "@/server/auth";
import { pipe, sortBy } from "fp-ts/function";

export const metadata = {
  title: "Leads - Leloghar",
};

export default async function LeadsPage() {
  const session = await auth();

  if (!session?.user?.id) {
    notFound();
  }

  const userId = session.user.id;

  // Get all enquiries for this user (as provider)
  const enquiries = await db.enquiry.findMany({
    where: {
      providerId: userId,
    },
    include: {
      listing: {
        include: {
          photos: { orderBy: { sortOrder: "asc" }, take: 1 },
          locality: true,
        },
      },
      leadNotes: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">My Leads</h1>

      {enquiries.length === 0 && (
        <p className="text-ink-soft">
          No enquiries yet. Be the first to receive an enquiry on your listings.
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border border-line rounded-md">
          <thead>
            <tr className="border-b border-line text-left text-sm text-ink">
              <th className="p-3">Listing</th>
              <th className="p-3">Status</th>
              <th className="p-3">Name</th>
              <th className="p-3">Date</th>
              <th className="p-3 actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {enquiries.map((enquiry) => {
              const listing = enquiry.listing;
              const firstPhoto = listing?.photos?.[0];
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
                  <td className="p-3">{enquiry.name || "Anonymous"}</td>
                  <td className="p-3">
                    <span className="text-[12px] text-ink-soft">
                      {new Date(enquiry.createdAt).toLocaleDateString()}
                    </span>
                  </td>
                  <td className="p-3">
                    <Details>
                      <Summary className="cursor-pointer text-[12px] text-ink-soft">
                        View details
                      </Summary>
                      <div className="mt-2 text-sm text-ink">
                        <p><strong>Name:</strong> {enquiry.name}</p>
                        <p><strong>Phone:</strong> {enquiry.phone}</p>
                        <p><strong>Message:</strong> {enquiry.message}</p>
                        <p><strong>Consent:</strong> {enquiry.consent ? "Yes" : "No"}</p>
                        {enquiry.leadNotes.length > 0 && (
                          <p>
                            <strong>Private note:</strong> {enquiry.leadNotes[0].note}
                          </p>
                        )}
                      </div>
                    </Details>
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
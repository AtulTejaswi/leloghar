import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { auth } from "@/server/auth";

export const metadata = {
  title: "Saved Listings - Leloghar",
};

export default async function SavedPage() {
  const session = await auth();

  if (!session?.user?.id) {
    notFound();
  }

  const userId = session.user.id;

  // Get all favorited listings for this user
  const favorites = await db.favorites.findMany({
    where: { userId },
    include: { listing: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Saved Listings</h1>
      
      {session.user.role !== "SEEKER" && (
        <p className="text-ink-soft">
          Only seekers can save listings. Please <a href="/login" className="text-brand hover:text-brand-600">log in</a>.
        </p>
      )}
      
      {session.user.role === "SEEKER" && favorites.length === 0 && (
        <p className="text-ink-soft">
          No saved listings yet. Click the heart button <span role="button" className="cursor-pointer underline text-brand" onClick={() => window.alert("Click heart on property cards to save them here!")}>on any property card</span> to save them.
        </p>
      )}
      
      {session.user.role === "SEEKER" && favorites.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map((fav) => (
            <li key={fav.listing.id} className="p-4 border rounded-md bg-surface hover:border-brand/20 transition-colors">
              <Link href={`/property/${fav.listing.id}`} className="block">
                {fav.listing.photos[0] ? (
                  <img
                    src={fav.listing.photos[0].storageKey ? `/api/placeholder/400x300` : `/api/placeholder/400x300`}
                    alt={fav.listing.title || "Property"}
                    width={400}
                    height={300}
                    className="rounded-md object-cover mb-3"
                  />
                ) : (
                  <div className="h-48 rounded-md bg-line-soft mb-3" />
                )}
                <h3 className="font-medium text-ink line-clamp-2">{fav.listing.title || "Untitled"}</h3>
                <p className="text-sm text-ink-soft">
                  {fav.listing.bedrooms} BHK • {fav.listing.price ? `${fav.listing.price}₹` : "Price on request"}
                </p>
              </Link>
            </li>
          ))}
        </div>
      )}
      
      {session.user.role === "SEEKER" && favorites.length > 0 && (
        <p className="text-ink-soft">
          {favorites.length} {favorites.length === 1 ? "listing saved" : `${favorites.length} listings saved`}
        </p>
      )}
    </div>
  );
}
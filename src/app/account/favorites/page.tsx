import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { EmptyState } from "@/components/ui";
import { ListingCard } from "@/components/listings/ListingCard";

export const metadata: Metadata = { title: "Saved homes" };

/** Every home the signed-in person kept (USER-01). Only live listings are shown. */
export default async function SavedPage() {
  const user = await requireUser();

  const favorites = await db.favorites.findMany({
    where: { userId: user.id, listing: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    include: {
      listing: {
        include: {
          photos: { orderBy: { sortOrder: "asc" }, take: 1 },
          locality: true,
          propertyType: true,
          owner: { select: { name: true, role: true, agencyName: true } },
        },
      },
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl">Saved homes</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {favorites.length === 0
            ? "The homes you keep for later appear here."
            : `${favorites.length} saved ${favorites.length === 1 ? "home" : "homes"}. Use the heart again to remove one.`}
        </p>
      </div>

      {favorites.length === 0 ? (
        <EmptyState
          title="No saved homes yet"
          description="Use the heart on any listing to keep it here."
          action={
            <Link href="/search?type=buy" className="text-sm font-medium text-brand hover:underline">
              Search homes
            </Link>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map((favorite) => (
            <li key={favorite.id}>
              <ListingCard
                listing={{ ...favorite.listing, isFavorited: true }}
                href={`/property/${favorite.listing.id}`}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

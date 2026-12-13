import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { EmptyState } from "@/components/ui";
import { ListingCard } from "@/components/listings/ListingCard";

export const metadata: Metadata = { title: "Saved homes" };

/**
 * The current schema allows one saved listing per account (Favorites.userId is
 * unique). The page says so, instead of pretending a list works.
 */
export default async function SavedPage() {
  const user = await requireUser();

  const favorite = await db.favorites.findFirst({
    where: { userId: user.id },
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
        <p className="mt-1 text-sm text-ink-soft">The home you kept for later.</p>
      </div>

      {!favorite || favorite.listing.status !== "PUBLISHED" ? (
        <EmptyState
          title="No saved home"
          description="Use the heart on a listing to keep one home here. Only one saved home fits today."
          action={
            <Link href="/search?type=buy" className="text-sm font-medium text-brand hover:underline">
              Search homes
            </Link>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <li>
            <ListingCard listing={favorite.listing} href={`/property/${favorite.listing.id}`} />
          </li>
        </ul>
      )}
    </div>
  );
}

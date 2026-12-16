import type { Metadata } from "next";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { ListingCard } from "@/components/listings/ListingCard";
import { FavoritesList } from "./favorites-list";

export const metadata: Metadata = { title: "Favourites" };

/** Every home the signed-in person kept (USER-01). Only live listings are shown. */
export default async function FavoritesPage() {
  const user = await requireUser();

  const favorites = await db.favorites.findMany({
    where: { userId: user.id, listing: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    include: {
      listing: {
        include: {
          photos: { orderBy: { sortOrder: "asc" }, take: 1 },
          _count: { select: { photos: true } },
          locality: true,
          propertyType: true,
          owner: { select: { name: true, role: true, agencyName: true } },
        },
      },
    },
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        bordered={false}
        title="Favourites"
        description={
          favorites.length === 0
            ? "The homes you keep for later appear here."
            : `${favorites.length} saved ${favorites.length === 1 ? "home" : "homes"}. Use the heart again to remove one.`
        }
      />

      {favorites.length === 0 ? (
        <EmptyState
          title="No saved homes yet"
          description="Use the heart on any listing to keep it here."
          action={
            <ButtonLink href="/search?type=buy" variant="secondary">
              Search homes
            </ButtonLink>
          }
        />
      ) : (
        <FavoritesList
          items={favorites.map((favorite) => ({
            id: favorite.listing.id,
            node: (
              <ListingCard
                listing={{ ...favorite.listing, isFavorited: true }}
                href={`/property/${favorite.listing.id}`}
              />
            ),
          }))}
        />
      )}
    </div>
  );
}

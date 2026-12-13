import { db } from "@/server/db";
import { auth } from "@/server/auth";

export async function toggleFavorite(listingId: string) {
  const session = await auth();

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const userId = session.user.id;

  // Check if the user has already favorited this listing
  const existingFavorite = await db.favorites.findFirst({
    where: {
      userId,
      listingId,
    },
  });

  if (existingFavorite) {
    // Remove the favorite
    await db.favorites.delete({
      where: { id: existingFavorite.id },
    });
    return { success: true, favorited: false };
  } else {
    // Add the favorite
    await db.favorites.create({
      data: {
        userId,
        listingId,
      },
    });
    return { success: true, favorited: true };
  }
}
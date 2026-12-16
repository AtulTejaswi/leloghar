-- One account can save many homes and many searches.
-- Favorites: replace the one-per-user unique index with one row per (user, listing).
DROP INDEX "Favorites_userId_key";

-- CreateIndex
CREATE UNIQUE INDEX "Favorites_userId_listingId_key" ON "Favorites"("userId", "listingId");

-- SavedSearch: drop the one-per-user unique index. The plain userId index stays.
DROP INDEX "SavedSearch_userId_key";

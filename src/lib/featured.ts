/** A Sponsored badge and top placement only last while a paid period is active. */
export function isFeaturedActive(
  listing: { featured: boolean; featuredUntil?: Date | null },
  now = new Date(),
): boolean {
  return Boolean(listing.featured && listing.featuredUntil && listing.featuredUntil.getTime() > now.getTime());
}

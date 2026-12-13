import { ListingCardSkeleton } from "@/components/listings/ListingCard";

/** Search reads from the database, so the first paint is a grid of grey blocks. */
export default function SearchLoading() {
  return (
    <div className="flex flex-col gap-5 py-2" aria-busy="true" aria-label="Loading search results">
      <div className="h-8 w-64 animate-pulse rounded-sm bg-line-soft" />
      <div className="h-28 w-full animate-pulse rounded-md bg-line-soft" />
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <li key={index}>
            <ListingCardSkeleton />
          </li>
        ))}
      </ul>
    </div>
  );
}

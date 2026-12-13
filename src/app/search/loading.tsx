import { Skeleton } from "@/components/ui";
import { ListingCardSkeleton } from "@/components/listings/ListingCard";

/** Search reads from the database, so the first paint is the real layout in grey. */
export default function SearchLoading() {
  return (
    <div className="flex flex-col gap-6 py-2" aria-busy="true" aria-label="Loading search results">
      <div className="flex flex-col gap-2 border-b border-line pb-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[264px_minmax(0,1fr)]">
        <div className="hidden flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4 lg:flex">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <li key={index}>
              <ListingCardSkeleton />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

import { ListingCardSkeleton, Skeleton } from "@/components/ui";

/** Root loading state: matches the home layout, no spinner. */
export default function RootLoading() {
  return (
    <div className="flex flex-col gap-section-md py-2 sm:gap-section-lg" aria-busy="true" aria-label="Loading page">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-52" />
        <Skeleton className="h-10 w-2/3 max-w-md" />
        <Skeleton className="h-4 w-1/2 max-w-lg" />
      </div>
      <Skeleton className="h-40 w-full rounded-[var(--radius-md)] lg:h-20" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-48" />
        <div className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-5 w-full" />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-7 w-44" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <ListingCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}

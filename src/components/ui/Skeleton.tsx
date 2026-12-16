export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-[var(--radius-sm)] bg-line-soft ${className}`} />;
}

/** Neutral warm block while a listing photo loads. Always 4:3, like the real photo. */
export function PhotoSkeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`aspect-[4/3] w-full animate-pulse rounded-[var(--radius-md)] bg-clay-soft ${className}`}
    />
  );
}

/** Matches the listing card shape so the grid does not jump. */
export function ListingCardSkeleton() {
  return (
    <div aria-hidden className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
      <PhotoSkeleton className="rounded-none" />
      <div className="flex flex-col gap-2 p-3">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  );
}

/** Matches a listing row with a photo on the left. */
export function ListingRowSkeleton() {
  return (
    <div aria-hidden className="flex gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-3">
      <Skeleton className="aspect-[4/3] w-32 shrink-0 rounded-[var(--radius-sm)] sm:w-44" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}

/** Matches the property detail page: gallery, facts and side card. */
export function DetailSkeleton() {
  return (
    <div aria-hidden className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-4">
        <PhotoSkeleton className="rounded-[var(--radius-lg)]" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-5 w-1/3" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))}
        </div>
        <Skeleton className="h-24 w-full" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-64 w-full rounded-[var(--radius-md)]" />
      </div>
    </div>
  );
}

/** A table row block for list pages. */
export function TableRowSkeleton({ columns = 4 }: { columns?: number }) {
  return (
    <tr aria-hidden>
      {Array.from({ length: columns }, (_, index) => (
        <td key={index} className="px-3 py-2.5">
          <Skeleton className="h-4 w-full" />
        </td>
      ))}
    </tr>
  );
}

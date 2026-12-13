import { Skeleton } from "@/components/ui";

/** Root loading state: a calm page frame, no spinner. */
export default function RootLoading() {
  return (
    <div className="flex flex-col gap-6 py-4" aria-busy="true" aria-label="Loading page">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-2/3 max-w-md" />
        <Skeleton className="h-4 w-1/2 max-w-sm" />
      </div>
      <Skeleton className="h-40 w-full rounded-[var(--radius-lg)]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="aspect-[4/3] w-full rounded-[var(--radius-md)]" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  );
}

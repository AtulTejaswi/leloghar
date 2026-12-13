export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-[var(--radius-sm)] bg-line-soft ${className}`} />;
}

/** Neutral warm block while a listing photo loads. */
export function PhotoSkeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`aspect-[4/3] w-full animate-pulse rounded-[var(--radius-md)] bg-clay-soft ${className}`}
    />
  );
}

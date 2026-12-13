export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-sm bg-line-soft ${className}`} />;
}

/** Neutral grey block while a listing photo loads, per SRS 6.2. */
export function PhotoSkeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`aspect-[4/3] w-full animate-pulse bg-line-soft ${className}`} />;
}

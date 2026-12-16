import { DetailSkeleton } from "@/components/ui";

/** Property page skeleton: gallery, facts and the contact card. */
export default function PropertyLoading() {
  return (
    <div className="flex flex-col gap-6 py-2" aria-busy="true" aria-label="Loading this home">
      <DetailSkeleton />
    </div>
  );
}

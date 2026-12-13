import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";
import { EmptyState } from "@/components/ui";

export const metadata: Metadata = { title: "Search" };

/** Placeholder until Phase 4 builds real search. Keeps today's links working. */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const type = params.type === "rent" ? "rent" : "buy";

  return (
    <div className="flex flex-col gap-4 py-4">
      <h1 className="text-2xl">
        {type === "rent" ? "Homes for rent" : "Homes for sale"} in {site.city}
      </h1>
      <EmptyState
        title="Search opens in Phase 4"
        description="Filters, sorting and the results list come with the search phase. Your links already carry the choice you made."
        action={
          <Link href="/" className="text-sm font-medium text-brand hover:underline">
            Back to home
          </Link>
        }
      />
    </div>
  );
}

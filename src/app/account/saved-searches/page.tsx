import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Saved searches" };

/** Saved searches are stored as a name plus a query string. */
function searchHref(filters: string): string {
  try {
    const parsed = JSON.parse(filters) as Record<string, string>;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value) params.set(key, value);
    }
    const query = params.toString();
    return `/search${query ? `?${query}` : "?type=buy"}`;
  } catch {
    return "/search?type=buy";
  }
}

export default async function SavedSearchesPage() {
  const user = await requireUser();

  const searches = await db.savedSearch.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl">Saved searches</h2>
        <p className="mt-1 text-sm text-ink-soft">Run a saved search again with one click.</p>
      </div>

      {searches.length === 0 ? (
        <EmptyState
          title="No saved searches"
          description="Email alerts for saved searches arrive with the alerts feature. Until then, bookmark a search link in your browser."
          action={
            <Link href="/search?type=rent" className="text-sm font-medium text-brand hover:underline">
              Search homes for rent
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line bg-surface">
          {searches.map((search) => (
            <li key={search.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div>
                <p className="text-sm font-medium">{search.name}</p>
                <p className="text-[13px] text-ink-soft">Saved {formatDate(search.createdAt)}</p>
              </div>
              <Link href={searchHref(search.filters)} className="text-sm font-medium text-brand hover:underline">
                Run search
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

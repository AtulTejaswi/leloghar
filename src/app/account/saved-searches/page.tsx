import type { Metadata } from "next";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { deleteSavedSearchAction } from "@/app/actions/saved-searches";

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

export default async function SavedSearchesPage({ searchParams }: PageProps<"/account/saved-searches">) {
  const user = await requireUser();
  const params = await searchParams;
  const removed = params.removed === "1";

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

      {removed ? (
        <p role="status" className="rounded-sm border border-brand/30 bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Saved search removed.
        </p>
      ) : null}

      {searches.length === 0 ? (
        <EmptyState
          title="No saved searches yet"
          description="On the search page, use Save this search. It will be ready to run here. Email alerts do not exist yet."
          action={
            <Link href="/search?type=rent" className="text-sm font-medium text-brand hover:underline">
              Search homes for rent
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
          {searches.map((search) => (
            <li key={search.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{search.name}</p>
                <p className="text-[13px] text-ink-soft">Saved {formatDate(search.createdAt)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <Link href={searchHref(search.filters)} className="text-sm font-medium text-brand hover:underline">
                  Run search
                </Link>
                <form action={deleteSavedSearchAction}>
                  <input type="hidden" name="id" value={search.id} />
                  <button
                    type="submit"
                    aria-label={`Remove ${search.name}`}
                    className="inline-flex size-9 items-center justify-center rounded-full border border-line text-ink-soft transition-colors hover:border-danger hover:text-danger"
                  >
                    <Trash2 className="size-4" aria-hidden strokeWidth={1.75} />
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

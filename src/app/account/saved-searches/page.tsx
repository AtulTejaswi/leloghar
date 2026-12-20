import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { Button, ButtonLink, Chip, EmptyState, Icon, Notice, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { deleteSavedSearchAction } from "@/app/actions/saved-searches";
import { activeFilterChips, parseSearchParams, type SearchQuery } from "@/server/listings/search";

export const metadata: Metadata = { title: "Saved searches" };

/** Saved searches are stored as a name plus a query string. */
function parseFilters(filters: string): { query: SearchQuery; params: Record<string, string> } {
  const params: Record<string, string> = {};
  try {
    const parsed = JSON.parse(filters) as Record<string, unknown>;
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value) params[key] = value;
    }
  } catch {
    // A broken row still opens the default search.
  }
  return { query: parseSearchParams(params), params };
}

function searchHref(params: Record<string, string>): string {
  const search = new URLSearchParams(params).toString();
  return `/search${search ? `?${search}` : "?type=buy"}`;
}

const sortLabel: Record<string, string> = {
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
};

export default async function SavedSearchesPage({ searchParams }: PageProps<"/account/saved-searches">) {
  const user = await requireUser();
  const params = await searchParams;
  const removed = params.removed === "1";

  const [searches, localities, propertyTypes] = await Promise.all([
    db.savedSearch.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    db.locality.findMany({ select: { slug: true, name: true } }),
    db.propertyType.findMany({ select: { slug: true, name: true } }),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        bordered={false}
        title="Saved searches"
        description="Run a saved search again with one click. We email you when new homes match."
      />

      {removed ? <Notice tone="success">Saved search removed.</Notice> : null}
      {!user.notifyEmail || !user.notifySavedSearches ? (
        <Notice
          tone="warn"
          action={
            <ButtonLink href="/account/profile" variant="secondary" size="sm">
              Email settings
            </ButtonLink>
          }
        >
          Email alerts for saved searches are off.
        </Notice>
      ) : null}

      {searches.length === 0 ? (
        <EmptyState
          title="No saved searches yet"
          description="On the search page, use Save this search. It will be ready to run here, and we email you when new homes match."
          action={
            <ButtonLink href="/search?type=rent" variant="secondary">
              Search homes for rent
            </ButtonLink>
          }
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
          {searches.map((search) => {
            const { query, params: stored } = parseFilters(search.filters);
            const chips = [
              query.type === "RENT" ? "For rent" : "For sale",
              ...activeFilterChips(query, { localities, propertyTypes }).map((chip) => chip.label),
              ...(query.sort !== "newest" ? [sortLabel[query.sort] ?? query.sort] : []),
            ];
            return (
              <li key={search.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{search.name || "Saved search"}</p>
                  <p className="mt-0.5 text-[13px] text-ink-soft">
                    Saved <span className="num">{formatDate(search.createdAt)}</span>
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Filters">
                    {chips.map((label) => (
                      <li key={label}>
                        <Chip>{label}</Chip>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <ButtonLink href={searchHref(stored)} variant="secondary" size="sm">
                    Open search
                  </ButtonLink>
                  <form action={deleteSavedSearchAction}>
                    <input type="hidden" name="id" value={search.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove ${search.name || "saved search"}`}
                      icon={<Icon name="trash" size={16} />}
                    >
                      Remove
                    </Button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-[13px] text-ink-soft">
        Need a new search?{" "}
        <Link href="/search?type=rent" className="font-medium text-brand hover:underline">
          Search homes
        </Link>
      </p>
    </div>
  );
}

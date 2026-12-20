import type { Prisma } from "@prisma/client";
import { appUrl } from "@/lib/app-url";
import { site } from "@/config/site";
import { formatShortPrice } from "@/lib/format";
import { db } from "@/server/db";
import { enqueueEmail } from "@/server/email-outbox";
import { buildWhere, parseSearchParams } from "@/server/listings/search";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Reads the stored JSON filter map and drops non-string values. */
function readFilters(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value) out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

/** Queue a digest for each active saved search that has new matching homes. */
export async function runSavedSearchJob(now = new Date()): Promise<{ searched: number; queued: number }> {
  const searches = await db.savedSearch.findMany({
    where: {
      isActive: true,
      user: {
        status: "ACTIVE",
        email: { not: null },
        notifyEmail: true,
        notifySavedSearches: true,
      },
    },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  let queued = 0;

  for (const search of searches) {
    if (!search.user.email) continue;

    const filters = readFilters(search.filters);
    const query = parseSearchParams(filters);
    const since = search.lastRunAt ?? new Date(now.getTime() - DAY_MS);

    // lastRunAt marks what the user has already been told about.
    const where: Prisma.ListingWhereInput = {
      ...buildWhere(query),
      publishedAt: { gt: since, lte: now },
    };

    const [matches, total] = await Promise.all([
      db.listing.findMany({
        where,
        orderBy: { publishedAt: "desc" },
        take: 10,
        select: {
          id: true,
          title: true,
          price: true,
          pricePeriod: true,
          transactionType: true,
          propertyType: { select: { name: true } },
          locality: { select: { name: true } },
        },
      }),
      db.listing.count({ where }),
    ]);

    if (total > 0) {
      const params = new URLSearchParams(filters);
      if (!params.has("type")) params.set("type", query.type === "RENT" ? "rent" : "buy");
      const searchLink = `${appUrl()}/search?${params.toString()}`;
      const name = search.name || "your saved search";
      const lines = matches.map((listing) => {
        const bits = [
          listing.transactionType === "RENT" ? "For rent" : "For sale",
          listing.propertyType?.name,
          listing.locality?.name,
          listing.price !== null ? formatShortPrice(listing.price, listing.pricePeriod) : null,
        ].filter(Boolean);
        return `- ${listing.title || "Untitled listing"} · ${bits.join(" · ")}`;
      });
      if (total > matches.length) lines.push(`- and ${total - matches.length} more`);

      await enqueueEmail({
        userId: search.user.id,
        toEmail: search.user.email,
        kind: "SAVED_SEARCH",
        unsubscribeScope: "saved-searches",
        dedupeKey: `saved-search:${search.id}:${since.toISOString()}`,
        subject: `${total} new home${total === 1 ? "" : "s"} match "${name}" · ${site.name}`,
        text:
          `Hi ${search.user.name},\n\n` +
          `${total} new home${total === 1 ? "" : "s"} match your saved search "${name}".\n\n` +
          `${lines.join("\n")}\n\n` +
          `Open the search: ${searchLink}\n\n` +
          site.name,
      });
      queued += 1;
    }

    await db.savedSearch.update({ where: { id: search.id }, data: { lastRunAt: now } });
  }

  return { searched: searches.length, queued };
}

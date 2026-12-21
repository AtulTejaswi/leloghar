import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";
import { db } from "@/server/db";
import {
  LANDING_MIN_LISTINGS,
  dealAction,
  getLandingInventory,
} from "@/server/listings/landing";

export const dynamic = "force-dynamic";

const STATIC_PATHS = ["/", "/post", "/pricing", "/listing-policy", "/privacy", "/terms", "/grievance"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const [inventory, listings] = await Promise.all([
    getLandingInventory(),
    db.listing.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { updatedAt: "desc" },
      select: { id: true, updatedAt: true },
    }),
  ]);

  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: `${base}${path === "/" ? "/" : path}`,
    lastModified: new Date(),
    changeFrequency: path === "/" ? "daily" : "weekly",
    priority: path === "/" ? 1 : 0.5,
  }));

  const citySlug = inventory.citySlug;
  if (citySlug) {
    const landing = (path: string, priority = 0.8): MetadataRoute.Sitemap[number] => ({
      url: `${base}${path}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority,
    });

    if (inventory.totals.BUY >= LANDING_MIN_LISTINGS) entries.push(landing(`/${citySlug}/${dealAction("BUY")}`));
    if (inventory.totals.RENT >= LANDING_MIN_LISTINGS) entries.push(landing(`/${citySlug}/${dealAction("RENT")}`));

    for (const locality of inventory.localities) {
      if (locality.sale >= LANDING_MIN_LISTINGS) {
        entries.push(landing(`/${citySlug}/${locality.slug}/flats-for-sale`, 0.7));
      }
      if (locality.rent >= LANDING_MIN_LISTINGS) {
        entries.push(landing(`/${citySlug}/${locality.slug}/flats-for-rent`, 0.7));
      }
      for (const deal of ["BUY", "RENT"] as const) {
        for (const bedrooms of [1, 2, 3, 4, 5]) {
          if ((locality.bhk[deal][bedrooms] ?? 0) >= LANDING_MIN_LISTINGS) {
            entries.push(
              landing(
                `/${citySlug}/${locality.slug}/${bedrooms}-bhk-flats-for-${deal === "RENT" ? "rent" : "sale"}`,
                0.6,
              ),
            );
          }
        }
      }
    }

    for (const type of inventory.propertyTypes) {
      if (type.sale >= LANDING_MIN_LISTINGS) {
        entries.push(landing(`/${citySlug}/${type.slug}-for-sale`, 0.6));
      }
      if (type.rent >= LANDING_MIN_LISTINGS) {
        entries.push(landing(`/${citySlug}/${type.slug}-for-rent`, 0.6));
      }
    }

    for (const row of inventory.budgets) {
      if (row.count >= LANDING_MIN_LISTINGS) entries.push(landing(`/${citySlug}/${row.budget.slug}`, 0.6));
    }
  }

  for (const listing of listings) {
    entries.push({
      url: `${base}/property/${listing.id}`,
      lastModified: listing.updatedAt,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  // Phase 8: Project SEO pages
  entries.push({
    url: `${base}/project/sample-project`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 0.5,
  });

  return entries;
}

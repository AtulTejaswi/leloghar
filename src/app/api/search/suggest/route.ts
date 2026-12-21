import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { site } from "@/config/site";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

type LocalityRow = { name: string; slug: string };
type SocietyRow = { society: string; localitySlug: string | null };

/**
 * Autosuggest for localities and societies using pg_trgm similarity.
 * Read-only, capped and cached briefly; never exposes private listings.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 60);
  const deal = url.searchParams.get("type") === "rent" ? "rent" : "buy";

  if (q.length < 2) {
    return NextResponse.json({ suggestions: [] }, { headers: { "Cache-Control": "public, max-age=30" } });
  }

  const escaped = q.replace(/[\\%_]/g, (match) => `\\${match}`);
  const pattern = `%${escaped}%`;

  try {
    const [localities, societies] = await Promise.all([
      db.$queryRaw<LocalityRow[]>(Prisma.sql`
        SELECT "name", "slug"
        FROM "Locality"
        WHERE "isActive" = true
          AND "cityId" = (SELECT "id" FROM "City" WHERE "name" = ${site.city} LIMIT 1)
          AND "name" ILIKE ${pattern} ESCAPE '\\'
        ORDER BY similarity("name", ${q}) DESC, "name" ASC
        LIMIT 5
      `),
      db.$queryRaw<SocietyRow[]>(Prisma.sql`
        SELECT "Listing"."society" AS "society", max(l."slug") AS "localitySlug"
        FROM "Listing"
        LEFT JOIN "Locality" l ON l."id" = "Listing"."localityId"
        WHERE "Listing"."status" = 'PUBLISHED'
          AND "Listing"."society" IS NOT NULL
          AND "Listing"."society" <> ''
          AND "Listing"."society" ILIKE ${pattern} ESCAPE '\\'
        GROUP BY "Listing"."society"
        ORDER BY max(similarity("Listing"."society", ${q})) DESC, "Listing"."society" ASC
        LIMIT 5
      `),
    ]);

    return NextResponse.json(
      {
        suggestions: [
          ...localities.map((locality) => ({
            type: "locality" as const,
            label: locality.name,
            href: `/search?type=${deal}&locality=${encodeURIComponent(locality.slug)}`,
          })),
          ...societies.map((row) => ({
            type: "society" as const,
            label: row.society,
            href: `/search?type=${deal}&q=${encodeURIComponent(row.society)}${
              row.localitySlug ? `&locality=${encodeURIComponent(row.localitySlug)}` : ""
            }`,
          })),
        ],
      },
      { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=60" } },
    );
  } catch (error) {
    console.error("suggest failed", error);
    return NextResponse.json({ suggestions: [] }, { status: 200 });
  }
}

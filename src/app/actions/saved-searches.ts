"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";
import { parseSearchParams, type SearchQuery } from "@/server/listings/search";

/**
 * Saved searches (USER-02): a name plus the filter query, stored as JSON.
 * The account page reads the JSON back into a /search link.
 */

const MAX_SAVED = 50;

/** The filters without pagination, as a plain string map. */
function filtersJson(query: SearchQuery): string {
  const params = new URLSearchParams();
  params.set("type", query.type === "RENT" ? "rent" : "buy");
  if (query.locality) params.set("locality", query.locality);
  if (query.propertyType) params.set("propertyType", query.propertyType);
  if (query.minPrice !== undefined) params.set("minPrice", String(query.minPrice));
  if (query.maxPrice !== undefined) params.set("maxPrice", String(query.maxPrice));
  if (query.bedrooms) params.set("bedrooms", String(query.bedrooms));
  if (query.furnishing) params.set("furnishing", query.furnishing);
  if (query.areaMin !== undefined) params.set("areaMin", String(query.areaMin));
  if (query.areaMax !== undefined) params.set("areaMax", String(query.areaMax));
  if (query.areaMin !== undefined || query.areaMax !== undefined) params.set("areaUnit", query.areaUnit);
  if (query.ready) params.set("ready", "1");
  if (query.postedBy) params.set("postedBy", query.postedBy);
  if (query.sort !== "newest") params.set("sort", query.sort);
  return JSON.stringify(Object.fromEntries(params));
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** Only our own search page, so the redirect cannot leave the site. */
function safeBack(formData: FormData): string {
  const back = text(formData, "back");
  return back.startsWith("/search") ? back : "/search?type=buy";
}

function backTo(back: string, key: "saved" | "savedErr", value: string): never {
  const separator = back.includes("?") ? "&" : "?";
  redirect(`${back}${separator}${key}=${encodeURIComponent(value)}`);
}

export async function saveSearchAction(formData: FormData): Promise<void> {
  const back = safeBack(formData);
  const user = await requireUserOrNull();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);

  const name = text(formData, "name").trim().slice(0, 80);
  if (name.length < 2) backTo(back, "savedErr", "Give this search a name.");

  const raw = Object.fromEntries(new URLSearchParams(text(formData, "query")));
  const filters = filtersJson(parseSearchParams(raw));

  // The same filters twice is the same search: keep one row and rename it.
  const existing = await db.savedSearch.findFirst({
    where: { userId: user.id, filters },
    select: { id: true },
  });

  if (existing) {
    await db.savedSearch.update({ where: { id: existing.id }, data: { name } });
  } else {
    const count = await db.savedSearch.count({ where: { userId: user.id } });
    if (count >= MAX_SAVED) {
      backTo(back, "savedErr", "You have reached 50 saved searches. Remove one first.");
    }
    await db.savedSearch.create({ data: { userId: user.id, name, filters, lastRunAt: new Date() } });
  }

  revalidatePath("/account/saved-searches");
  backTo(back, "saved", "1");
}

export async function deleteSavedSearchAction(formData: FormData): Promise<void> {
  const user = await requireUserOrNull();
  if (!user) redirect("/login");

  const id = text(formData, "id").slice(0, 40);
  if (id) {
    await db.savedSearch.deleteMany({ where: { id, userId: user.id } });
  }

  revalidatePath("/account/saved-searches");
  redirect("/account/saved-searches?removed=1");
}

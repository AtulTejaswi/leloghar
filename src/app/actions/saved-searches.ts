"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";
import { readStoredFilters, searchFiltersObject, parseSearchParams } from "@/server/listings/search";

/**
 * Saved searches (USER-02): a name plus the filter map, stored as JSONB.
 * The account page reads the JSON back into a /search link.
 */

const MAX_SAVED = 50;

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

function sameFilters(stored: unknown, wanted: Record<string, string>): boolean {
  const existing = readStoredFilters(stored);
  const a = Object.keys(existing).sort();
  const b = Object.keys(wanted).sort();
  return a.length === b.length && a.every((key, index) => key === b[index] && existing[key] === wanted[key]);
}

export async function saveSearchAction(formData: FormData): Promise<void> {
  const back = safeBack(formData);
  const user = await requireUserOrNull();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);

  const name = text(formData, "name").trim().slice(0, 80);
  if (name.length < 2) backTo(back, "savedErr", "Give this search a name.");

  const raw = Object.fromEntries(new URLSearchParams(text(formData, "query")));
  const filters = searchFiltersObject(parseSearchParams(raw));

  // The same filters twice is the same search: keep one row and rename it.
  const rows = await db.savedSearch.findMany({
    where: { userId: user.id },
    select: { id: true, filters: true },
  });
  const existing = rows.find((row) => sameFilters(row.filters, filters));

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

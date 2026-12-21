import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { logError } from "@/lib/monitoring";
import {
  isNearbyCacheFresh,
  overpassQuery,
  parseCachedNearby,
  parseOverpassElements,
  type NearbyPlace,
} from "@/lib/nearby";

export {
  formatNearbyDistance,
  isNearbyPlace,
  NEARBY_CACHE_DAYS,
  NEARBY_CATEGORY_LABEL,
  NEARBY_CATEGORY_ORDER,
  parseCachedNearby,
  parseOverpassElements,
  type NearbyCategory,
  type NearbyPlace,
} from "@/lib/nearby";

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

type FetchLike = typeof fetch;

export type NearbyOptions = {
  now?: Date;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  /** Test helper: ignore the cached row and ask Overpass again. */
  force?: boolean;
};

/**
 * Server-side OSM Overpass call, cached on the locality row for 30 days.
 * A slow or failed Overpass call never breaks the property page: the last
 * cached list (or an empty list) is shown and stored so we do not retry on
 * every request.
 */
export async function fetchNearbyOverpass(
  lat: number,
  lng: number,
  options: { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<NearbyPlace[]> {
  const timeoutMs = options.timeoutMs ?? Number(process.env.OVERPASS_TIMEOUT_MS ?? 1500);
  const fetchImpl = options.fetchImpl ?? fetch;
  const body = new URLSearchParams({ data: overpassQuery(lat, lng) });

  const response = await fetchImpl(OVERPASS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "Leloghar/1.0 (nearby places cache)",
    },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Overpass returned ${response.status}`);
  const json = (await response.json()) as { elements?: unknown };
  return parseOverpassElements(json.elements, { lat, lng });
}

export type LocalityNearbyInput = {
  id: string;
  lat: number | null;
  lng: number | null;
  nearbyPlaces?: unknown;
  nearbyFetchedAt?: Date | null;
};

export async function getNearbyPlacesForLocality(
  locality: LocalityNearbyInput,
  options: NearbyOptions = {},
): Promise<NearbyPlace[]> {
  const now = options.now ?? new Date();
  const cached = parseCachedNearby(locality.nearbyPlaces);

  if (!options.force && localeCacheUsable(locality, now)) return cached;
  if (typeof locality.lat !== "number" || typeof locality.lng !== "number") return cached;

  let places = cached;
  try {
    places = await fetchNearbyOverpass(locality.lat, locality.lng, {
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
    });
  } catch (error) {
    await logError(error, "fetch nearby Overpass", { localityId: locality.id });
    places = cached;
  }

  // Cache even an empty result briefly, so a blocked Overpass does not slow every page.
  try {
    await db.locality.update({
      where: { id: locality.id },
      data: {
        nearbyPlaces: places as unknown as Prisma.InputJsonValue,
        nearbyFetchedAt: now,
      },
    });
  } catch (error) {
    await logError(error, "store nearby cache", { localityId: locality.id });
  }
  return places;
}

function localeCacheUsable(locality: LocalityNearbyInput, now: Date): boolean {
  if (!isNearbyCacheFresh(locality.nearbyFetchedAt, now)) return false;
  const cached = parseCachedNearby(locality.nearbyPlaces);
  // An empty cache from a failed call retries after one day rather than 30.
  if (cached.length === 0 && locality.nearbyFetchedAt) {
    return now.getTime() - locality.nearbyFetchedAt.getTime() < 24 * 60 * 60 * 1000;
  }
  return true;
}

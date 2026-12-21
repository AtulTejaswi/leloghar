import { haversineKm } from "@/lib/geo";

export type NearbyCategory = "school" | "hospital" | "metro" | "mall";

export type NearbyPlace = {
  name: string;
  category: NearbyCategory;
  lat: number;
  lng: number;
  distanceMeters: number | null;
};

export const NEARBY_CATEGORY_LABEL: Record<NearbyCategory, string> = {
  school: "Schools and colleges",
  hospital: "Hospitals and clinics",
  metro: "Metro and railway",
  mall: "Malls",
};

export const NEARBY_CATEGORY_ORDER: NearbyCategory[] = ["metro", "school", "hospital", "mall"];

type OverpassElement = {
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
};

const DAY_MS = 24 * 60 * 60 * 1000;
export const NEARBY_CACHE_DAYS = 30;
export const NEARBY_RADIUS_METRES = 1500;

export function overpassQuery(lat: number, lng: number, radius = NEARBY_RADIUS_METRES): string {
  const around = `(around:${Math.round(radius)},${lat},${lng})`;
  return [
    "[out:json][timeout:10];",
    "(",
    `nwr["amenity"~"^(school|college|university|kindergarten|hospital|clinic|doctors)$"]${around};`,
    `nwr["railway"~"^(station|subway_entrance|tram_stop|halt)$"]${around};`,
    `nwr["station"="subway"]${around};`,
    `nwr["public_transport"="station"]${around};`,
    `nwr["shop"="mall"]${around};`,
    ");",
    "out center 60;",
  ].join("");
}

function categoryFor(tags: Record<string, string>): NearbyCategory | null {
  if (tags.shop === "mall") return "mall";
  if (
    tags.railway === "station" ||
    tags.railway === "subway_entrance" ||
    tags.railway === "tram_stop" ||
    tags.railway === "halt" ||
    tags.station === "subway" ||
    tags.public_transport === "station"
  ) {
    return "metro";
  }
  if (
    tags.amenity === "hospital" ||
    tags.amenity === "clinic" ||
    tags.amenity === "doctors" ||
    tags.healthcare === "hospital"
  ) {
    return "hospital";
  }
  if (
    tags.amenity === "school" ||
    tags.amenity === "college" ||
    tags.amenity === "university" ||
    tags.amenity === "kindergarten" ||
    tags.office === "educational_institution"
  ) {
    return "school";
  }
  return null;
}

/**
 * Turns raw Overpass elements into a small, stable list. We keep the nearest
 * five per category, remove duplicate names, and ignore anything unnamed.
 */
export function parseOverpassElements(
  elements: unknown,
  center?: { lat: number; lng: number } | null,
): NearbyPlace[] {
  if (!Array.isArray(elements)) return [];
  const out: NearbyPlace[] = [];
  const seen = new Set<string>();

  for (const raw of elements as OverpassElement[]) {
    const tags = raw?.tags;
    if (!tags) continue;
    const category = categoryFor(tags);
    if (!category) continue;
    const name = (tags.name ?? tags["name:en"] ?? "").trim().slice(0, 120);
    if (name.length < 2) continue;
    const lat = typeof raw.lat === "number" ? raw.lat : raw.center?.lat;
    const lng = typeof raw.lon === "number" ? raw.lon : raw.center?.lon;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const key = `${category}:${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const distanceMeters =
      center && Number.isFinite(center.lat) && Number.isFinite(center.lng)
        ? Math.round(haversineKm(center, { lat, lng }) * 1000)
        : null;
    out.push({ name, category, lat, lng, distanceMeters });
  }

  const sorted = out.sort((a, b) => {
    if (a.distanceMeters !== null && b.distanceMeters !== null) return a.distanceMeters - b.distanceMeters;
    if (a.distanceMeters === null && b.distanceMeters !== null) return 1;
    if (a.distanceMeters !== null && b.distanceMeters === null) return -1;
    return a.name.localeCompare(b.name);
  });

  const counts: Record<NearbyCategory, number> = { school: 0, hospital: 0, metro: 0, mall: 0 };
  const limited: NearbyPlace[] = [];
  for (const place of sorted) {
    if (counts[place.category] >= 5) continue;
    counts[place.category] += 1;
    limited.push(place);
  }
  return limited;
}

export function isNearbyPlace(value: unknown): value is NearbyPlace {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.name === "string" &&
    (row.category === "school" ||
      row.category === "hospital" ||
      row.category === "metro" ||
      row.category === "mall") &&
    typeof row.lat === "number" &&
    typeof row.lng === "number" &&
    (row.distanceMeters === null || typeof row.distanceMeters === "number")
  );
}

export function parseCachedNearby(value: unknown): NearbyPlace[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isNearbyPlace).slice(0, 20);
}

export function isNearbyCacheFresh(fetchedAt: Date | null | undefined, now = new Date()): boolean {
  if (!fetchedAt) return false;
  return now.getTime() - fetchedAt.getTime() < NEARBY_CACHE_DAYS * DAY_MS;
}

/** "850 m" or "1.8 km" */
export function formatNearbyDistance(meters: number | null): string | null {
  if (meters === null) return null;
  if (meters < 1000) return `${Math.max(50, Math.round(meters / 50) * 50)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export { haversineKm };

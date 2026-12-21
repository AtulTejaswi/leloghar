/**
 * Coarse map coordinates.
 *
 * Listings never publish an exact home location: a listing with no coordinates
 * falls back to a deterministic point near its locality centre, and even a
 * stored point is rounded. The same listing always lands on the same spot.
 */

type Point = { lat: number; lng: number };

function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function offset(seed: string, spread: number): { dLat: number; dLng: number } {
  const h = hash(seed);
  // Two fractions in [-1, 1] from one hash.
  const a = ((h & 0xffff) / 0xffff) * 2 - 1;
  const b = (((h >>> 16) & 0xffff) / 0xffff) * 2 - 1;
  return { dLat: a * spread, dLng: b * spread };
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

export function listingMapPoint(listing: {
  id: string;
  lat?: number | null;
  lng?: number | null;
  locality?: { lat?: number | null; lng?: number | null } | null;
}): Point | null {
  if (typeof listing.lat === "number" && typeof listing.lng === "number") {
    const jitter = offset(listing.id, 0.0006);
    return { lat: round4(listing.lat + jitter.dLat), lng: round4(listing.lng + jitter.dLng) };
  }
  const baseLat = listing.locality?.lat;
  const baseLng = listing.locality?.lng;
  if (typeof baseLat !== "number" || typeof baseLng !== "number") return null;
  const jitter = offset(listing.id, 0.005);
  return { lat: round4(baseLat + jitter.dLat), lng: round4(baseLng + jitter.dLng) };
}

export function localityPoint(locality: { lat?: number | null; lng?: number | null }): Point | null {
  if (typeof locality.lat === "number" && typeof locality.lng === "number") {
    return { lat: round4(locality.lat), lng: round4(locality.lng) };
  }
  return null;
}

/** Great-circle distance in kilometres between two coarse points. */
export function haversineKm(a: Point, b: Point): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

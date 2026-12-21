/**
 * Area units and conversions.
 *
 * Listings keep their own unit (SRS 5: never mix units in a filter). These
 * helpers are only for derived display (price per sq ft) and sorting.
 */

export const AREA_UNIT_KEYS = ["SQ_FT", "SQ_M", "SQ_YD", "GUNTHA", "ACRE", "HECTARE"] as const;
export type AreaUnitKey = (typeof AREA_UNIT_KEYS)[number];

export const SQFT_PER_UNIT: Record<AreaUnitKey, number> = {
  SQ_FT: 1,
  SQ_M: 10.7639104,
  SQ_YD: 9,
  // 1 guntha = 1/40 acre = 1089 sq ft, the standard Maharashtra land unit.
  GUNTHA: 1089,
  ACRE: 43560,
  HECTARE: 107_639.104,
};

export function areaToSqFt(value: number | null | undefined, unit: string | null | undefined): number | null {
  if (!value || value <= 0 || !unit) return null;
  const factor = SQFT_PER_UNIT[unit as AreaUnitKey];
  if (!factor) return null;
  return value * factor;
}

/** Rupees per sq ft, or null when price or area is missing. */
export function pricePerSqFtValue(
  price: number | null | undefined,
  areaValue: number | null | undefined,
  unit: string | null | undefined,
): number | null {
  if (!price || price <= 0) return null;
  const sqft = areaToSqFt(areaValue, unit);
  if (!sqft) return null;
  return price / sqft;
}

/** Display helpers. Money is stored as whole rupees and formatted only here. */

/** 1250000 -> "12,50,000" using Indian digit grouping. */
export function formatInr(value: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
}

/** 1250000 -> "₹12,50,000". */
export function formatRupees(value: number): string {
  return `₹${formatInr(value)}`;
}

/** Short price: ₹85 L, ₹1.2 Cr, or ₹25,000 / month for rent. */
export function formatShortPrice(value: number, period?: string | null): string {
  if (period === "MONTH" || period === "YEAR") {
    return `${formatRupees(value)} / ${period === "MONTH" ? "month" : "year"}`;
  }
  if (value >= 10_000_000) {
    const crore = value / 10_000_000;
    return `₹${Number.isInteger(crore) ? crore.toFixed(0) : crore.toFixed(1)} Cr`;
  }
  if (value >= 100_000) {
    const lakh = value / 100_000;
    return `₹${Number.isInteger(lakh) ? lakh.toFixed(0) : lakh.toFixed(1)} L`;
  }
  return formatRupees(value);
}

import { pricePerSqFtValue } from "@/lib/area";

/** Price per sq ft, converted from any area unit. */
export function pricePerSqft(price: number | null, areaValue: number | null, areaUnit: string | null): string | null {
  const value = pricePerSqFtValue(price, areaValue, areaUnit);
  if (value === null) return null;
  return `${formatRupees(Math.round(value))} / sq ft`;
}

/** 850 -> "850 sq ft" */
export function formatArea(value: number, unit = "sq ft"): string {
  return `${formatInr(value)} ${unit}`;
}

/** True when the date is inside the last `days` days. Kept out of render code. */
export function isRecent(date: Date | null | undefined, days = 7): boolean {
  if (!date) return false;
  return Date.now() - date.getTime() < days * 24 * 60 * 60 * 1000;
}

/** A short date like "13 Dec 2026". */
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

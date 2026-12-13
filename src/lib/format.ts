/** Display helpers. Money is stored as whole rupees and formatted only here. */

/** 1250000 -> "12,50,000" using Indian digit grouping. */
export function formatInr(value: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
}

/** 1250000 -> "₹12,50,000". */
export function formatRupees(value: number): string {
  return `₹${formatInr(value)}`;
}

/** 850 -> "850 sq ft" */
export function formatArea(value: number, unit = "sq ft"): string {
  return `${formatInr(value)} ${unit}`;
}

/** A short date like "13 Dec 2026". */
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

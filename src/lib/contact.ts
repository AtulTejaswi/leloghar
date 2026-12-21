export const ENQUIRY_KINDS = ["ENQUIRY", "CALLBACK", "VISIT"] as const;
export type EnquiryKindValue = (typeof ENQUIRY_KINDS)[number];

export const ENQUIRY_KIND_LABEL: Record<EnquiryKindValue, string> = {
  ENQUIRY: "Send enquiry",
  CALLBACK: "Request callback",
  VISIT: "Schedule a visit",
};

export const ENQUIRY_KIND_BADGE: Record<EnquiryKindValue, string> = {
  ENQUIRY: "Enquiry",
  CALLBACK: "Callback request",
  VISIT: "Visit request",
};

export const ENQUIRY_SLOTS = ["MORNING", "AFTERNOON", "EVENING"] as const;
export type EnquirySlotValue = (typeof ENQUIRY_SLOTS)[number];

export const ENQUIRY_SLOT_LABEL: Record<EnquirySlotValue, string> = {
  MORNING: "Morning (10 am to 1 pm)",
  AFTERNOON: "Afternoon (1 pm to 4 pm)",
  EVENING: "Evening (4 pm to 7 pm)",
};

export const ENQUIRY_SLOT_SHORT: Record<EnquirySlotValue, string> = {
  MORNING: "Morning",
  AFTERNOON: "Afternoon",
  EVENING: "Evening",
};

export function isEnquiryKind(value: string): value is EnquiryKindValue {
  return (ENQUIRY_KINDS as readonly string[]).includes(value);
}

export function isEnquirySlot(value: string): value is EnquirySlotValue {
  return (ENQUIRY_SLOTS as readonly string[]).includes(value);
}

/** Date (YYYY-MM-DD) shown by date inputs, in UTC so server and browser agree. */
export function dateInputValue(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** Visitors may ask for a callback or visit from today through 30 days ahead. */
export function preferredDateWindow(now = new Date()): { min: string; max: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
  return { min: dateInputValue(start), max: dateInputValue(end) };
}

/** The preferred day is stored at noon UTC to avoid timezone day-shift. */
export function normalisePreferredDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12, 0, 0, 0));
}

export function isPreferredDateInWindow(date: Date, now = new Date()): boolean {
  const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return day >= today && day <= today + 30 * 24 * 60 * 60 * 1000;
}

export function slotLabel(value: string | null | undefined): string | null {
  if (!value || !isEnquirySlot(value)) return null;
  return ENQUIRY_SLOT_SHORT[value];
}

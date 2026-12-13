import type { ReportReason } from "@prisma/client";

/**
 * The list a moderator picks from. SRS asks for a configurable list plus free text.
 * Changing this file changes the dropdown; no database change is needed.
 */
export const moderationReasons: { code: string; label: string }[] = [
  { code: "PRICE_WRONG", label: "Price looks wrong or misleading" },
  { code: "ADDRESS_UNCLEAR", label: "Locality or address is not clear" },
  { code: "PHOTOS_BAD", label: "Photos do not show the property" },
  { code: "DUPLICATE", label: "Another listing for the same property" },
  { code: "SPAM", label: "Spam, or not a real property" },
  { code: "CONTACT_IN_TEXT", label: "Phone number or link in the description" },
  { code: "NOT_AVAILABLE", label: "Property is no longer available" },
  { code: "OTHER", label: "Other (write the reason)" },
];

export function reasonLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  return moderationReasons.find((reason) => reason.code === code)?.label ?? null;
}

export const reportReasonLabel: Record<ReportReason, string> = {
  WRONG_INFO: "Wrong information",
  FRAUD: "Looks like a fraud",
  ALREADY_SOLD: "Already sold or rented",
  DUPLICATE: "Same property listed twice",
  WRONG_PHONE: "Phone number does not work",
  OTHER: "Something else",
};

/** Enquiry statuses a provider can set. Stored as plain words in Enquiry.status. */
export const LEAD_STATUSES = ["New", "Contacted", "Visit planned", "Closed"] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

export function leadTone(status: string): "brand" | "warn" | "neutral" {
  if (status === "New") return "brand";
  if (status === "Contacted" || status === "Visit planned") return "warn";
  return "neutral";
}

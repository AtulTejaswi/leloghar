import type { LeadStatus } from "@prisma/client";

/** Enquiry statuses a provider can set. Stored as a database enum. */
export const LEAD_STATUSES = ["NEW", "CONTACTED", "VISIT_PLANNED", "CLOSED"] as const;

export type LeadStatusValue = (typeof LEAD_STATUSES)[number];

export const leadStatusLabel: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  VISIT_PLANNED: "Visit planned",
  CLOSED: "Closed",
};

export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

export function leadTone(status: LeadStatus | string): "brand" | "warn" | "neutral" {
  if (status === "NEW") return "brand";
  if (status === "CONTACTED" || status === "VISIT_PLANNED") return "warn";
  return "neutral";
}

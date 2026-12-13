/**
 * One place for product-level values.
 * The name and the launch city are decisions (SRS Section 8), so they live here
 * and nowhere else. Change them here and the whole app follows.
 */
export const site = {
  name: "Leloghar",
  tagline: "Property for sale and rent in Pune",
  city: "Pune",
  currency: "INR",
  supportEmail: "support@leloghar.example",
  /** Published contact for complaints. A named person must replace this before launch. */
  grievanceEmail: "grievance@leloghar.example",
  grievanceOfficer: "Grievance Officer",
  /** Shown on the policy pages. Change it when the text changes. */
  legalUpdated: "13 December 2026",
} as const;

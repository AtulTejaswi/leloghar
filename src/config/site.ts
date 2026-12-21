/**
 * One place for product-level values.
 * The name and the launch city are decisions (SRS Section 8), so they live here
 * and nowhere else. Change them here and the whole app follows.
 *
 * Legal contacts are environment-driven so the production operator can set the
 * real mailbox and the named Grievance Officer without a code change (IT Rules
 * 2021 require the name to be published). The defaults are safe launch values,
 * not placeholder `.example` addresses.
 */
export const site = {
  name: "Leloghar",
  tagline: "Property for sale and rent in Pune",
  city: "Pune",
  currency: "INR",
  supportEmail: process.env.SUPPORT_EMAIL ?? "support@leloghar.com",
  /** Published contact for complaints. Set GRIEVANCE_EMAIL in production. */
  grievanceEmail: process.env.GRIEVANCE_EMAIL ?? "grievance@leloghar.com",
  /** A named person must publish this before launch: set GRIEVANCE_OFFICER. */
  grievanceOfficer: process.env.GRIEVANCE_OFFICER ?? "Grievance Officer, Leloghar",
  /** Shown on the policy pages. Change it when the text changes. */
  legalUpdated: "13 December 2026",
} as const;

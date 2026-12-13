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
} as const;

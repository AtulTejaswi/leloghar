import type {
  AreaType,
  AreaUnit,
  Facing,
  Furnishing,
  ListingStatus,
  PossessionStatus,
  PricePeriod,
  ReportReason,
  TransactionType,
} from "@prisma/client";

/** One place for the words the user sees. The database keeps the enum value. */

export const transactionLabel: Record<TransactionType, string> = {
  BUY: "For sale",
  RENT: "For rent",
};

export const pricePeriodLabel: Record<PricePeriod, string> = {
  MONTH: "per month",
  YEAR: "per year",
};

export const areaTypeLabel: Record<AreaType, string> = {
  CARPET: "Carpet area",
  BUILT_UP: "Built-up area",
  SUPER_BUILT_UP: "Super built-up area",
  PLOT: "Plot area",
};

export const areaUnitLabel: Record<AreaUnit, string> = {
  SQ_FT: "sq ft",
  SQ_M: "sq m",
  SQ_YD: "sq yd",
  GUNTHA: "guntha",
  ACRE: "acre",
  HECTARE: "hectare",
};

export const furnishingLabel: Record<Furnishing, string> = {
  UNFURNISHED: "Unfurnished",
  SEMI_FURNISHED: "Semi-furnished",
  FURNISHED: "Furnished",
};

export const facingLabel: Record<Facing, string> = {
  EAST: "East",
  WEST: "West",
  NORTH: "North",
  SOUTH: "South",
  NORTH_EAST: "North-east",
  NORTH_WEST: "North-west",
  SOUTH_EAST: "South-east",
  SOUTH_WEST: "South-west",
};

export const possessionLabel: Record<PossessionStatus, string> = {
  READY: "Ready to move",
  UNDER_CONSTRUCTION: "Under construction",
};

export const statusLabel: Record<ListingStatus, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "In review",
  PUBLISHED: "Published",
  NEEDS_CHANGES: "Needs changes",
  REJECTED: "Rejected",
  PAUSED: "Paused",
  EXPIRED: "Expired",
  CLOSED: "Closed",
  SUSPENDED: "Suspended",
};

/** Badge colour per status. Published is the only happy one. */
export const statusTone: Record<ListingStatus, "neutral" | "brand" | "warn" | "danger"> = {
  DRAFT: "neutral",
  PENDING_REVIEW: "warn",
  PUBLISHED: "brand",
  NEEDS_CHANGES: "warn",
  REJECTED: "danger",
  PAUSED: "neutral",
  EXPIRED: "warn",
  CLOSED: "neutral",
  SUSPENDED: "danger",
};

/** Why a user reported a listing (SRCH-10). The label is what the reporter sees. */
export const reportReasonLabel: Record<ReportReason, string> = {
  WRONG_INFO: "Wrong details",
  FRAUD: "Looks like fraud",
  ALREADY_SOLD: "Already sold or rented",
  DUPLICATE: "Same property listed twice",
  WRONG_PHONE: "Phone number does not work",
  OTHER: "Something else",
};

/** "2 BHK" or null when the value was not given. Never "0 BHK". */
export function bhkLabel(bedrooms: number | null | undefined): string | null {
  if (bedrooms === null || bedrooms === undefined) return null;
  return `${bedrooms} BHK`;
}

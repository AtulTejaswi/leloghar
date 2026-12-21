import { z } from "zod";

/**
 * Maharashtra RERA registration numbers are letters (A for agents, P for
 * projects) followed by digits. We accept a small family of formats and store
 * the value without spaces or hyphens, uppercase. Shown "as supplied".
 */
const RERA_PATTERN = /^[A-Z]{1,3}\d{6,14}$/;

export function normaliseReraNumber(value: string | null | undefined): string | null {
  const cleaned = (value ?? "").trim().toUpperCase().replace(/[\s-]+/g, "");
  if (!cleaned) return null;
  return RERA_PATTERN.test(cleaned) ? cleaned : null;
}

export function isValidReraNumber(value: string | null | undefined): boolean {
  if (!value || !value.trim()) return true;
  return normaliseReraNumber(value) !== null;
}

export const RERA_FORMAT_HINT = "RERA number like A52100001234 (letters, then 6–14 digits).";

/** Shared Zod field. Empty becomes undefined; invalid text fails with one plain message. */
export const reraNumberSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return undefined;
    const cleaned = value.trim().toUpperCase().replace(/[\s-]+/g, "");
    return cleaned === "" ? undefined : cleaned;
  },
  z
    .string()
    .max(30, "Keep the RERA number under 30 characters.")
    .regex(RERA_PATTERN, RERA_FORMAT_HINT)
    .optional(),
);

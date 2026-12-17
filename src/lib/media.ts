/** Small media helpers safe for both server and client components (no sharp here). */

/** Three sizes cover the card, the gallery and the thumbnail. */
export const PHOTO_WIDTHS = { full: 1600, card: 800, thumb: 320 } as const;
export type PhotoSize = keyof typeof PHOTO_WIDTHS;

export function photoUrl(baseKey: string, size: PhotoSize): string {
  const base = (process.env.S3_PUBLIC_URL ?? "/api/media").replace(/\/$/, "");
  return `${base}/${baseKey}-${size}.webp`;
}

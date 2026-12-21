import sharp, { type Metadata } from "sharp";
import { PHOTO_WIDTHS, photoUrl, type PhotoSize } from "@/lib/media";
import { computeDHash } from "./phash";
import { putObject } from "./s3";

export { PHOTO_WIDTHS, photoUrl };
export type { PhotoSize };

export const MAX_PHOTO_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_PHOTOS_PER_LISTING = 15;
export const MAX_FLOOR_PLANS_PER_LISTING = 5;
export const ACCEPTED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;

export function photoKey(listingId: string, photoId: string, size: PhotoSize): string {
  return `listings/${listingId}/${photoId}-${size}.webp`;
}

export type ProcessedPhoto = {
  width: number;
  height: number;
  sizeBytes: number;
  /** Base key without a size suffix: listings/<listing>/<photo>. */
  baseKey: string;
  /** 64-bit difference hash (16 hex chars) for duplicate-photo hints. */
  perceptualHash: string | null;
};

export class PhotoRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PhotoRejected";
  }
}

/**
 * Checks a photo by its content, not its file name, then re-encodes it three times.
 * Re-encoding also drops EXIF data, which is where phone cameras hide GPS coordinates.
 */
export async function processPhoto(input: {
  buffer: Buffer;
  listingId: string;
  photoId: string;
  declaredType?: string | null;
}): Promise<ProcessedPhoto> {
  if (!input.declaredType || !ACCEPTED_MIME.includes(input.declaredType as (typeof ACCEPTED_MIME)[number])) {
    throw new PhotoRejected("Only JPEG, PNG and WebP photos are accepted.");
  }
  if (input.buffer.byteLength > MAX_PHOTO_BYTES) {
    throw new PhotoRejected("Each photo must be 8 MB or smaller.");
  }

  // sharp fails on anything that is not a real image, so a renamed .exe stops here.
  let metadata: Metadata;
  try {
    metadata = await sharp(input.buffer, { failOn: "error" }).metadata();
  } catch {
    throw new PhotoRejected("That file is not a valid image.");
  }
  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw new PhotoRejected("Only JPEG, PNG and WebP photos are accepted.");
  }
  if (!metadata.width || !metadata.height) {
    throw new PhotoRejected("That image has no readable size.");
  }

  const baseKey = `listings/${input.listingId}/${input.photoId}`;
  let full = { width: 0, height: 0, sizeBytes: 0 };
  const perceptualHash = await computeDHash(input.buffer).catch(() => null);

  for (const size of Object.keys(PHOTO_WIDTHS) as PhotoSize[]) {
    // No .withMetadata() call: EXIF, including GPS, is dropped on purpose.
    const buffer = await sharp(input.buffer, { failOn: "error" })
      .rotate() // honour phone orientation before stripping EXIF
      .resize({ width: PHOTO_WIDTHS[size], withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    const info = await sharp(buffer).metadata();
    await putObject(photoKey(input.listingId, input.photoId, size), buffer, "image/webp");

    if (size === "full") {
      full = { width: info.width ?? 0, height: info.height ?? 0, sizeBytes: buffer.byteLength };
    }
  }

  return { ...full, baseKey, perceptualHash };
}

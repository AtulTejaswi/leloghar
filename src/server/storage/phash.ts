import sharp from "sharp";

/**
 * A 64-bit difference hash (dHash). Two images with the same photo re-encoded
 * or lightly cropped land close together; exact copies share the same hex.
 */
export async function computeDHash(buffer: Buffer): Promise<string> {
  const { data } = await sharp(buffer, { failOn: "error" })
    .rotate()
    .resize(9, 8, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let bits = "";
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const left = data[row * 9 + col] ?? 0;
      const right = data[row * 9 + col + 1] ?? 0;
      bits += left < right ? "1" : "0";
    }
  }
  return BigInt(`0b${bits}`).toString(16).padStart(16, "0");
}

function hexBits(hex: string): bigint | null {
  if (!/^[0-9a-f]{16}$/i.test(hex)) return null;
  return BigInt(`0x${hex}`);
}

/** Number of differing bits between two 16-char hex hashes (null if malformed). */
export function hammingDistance(a: string, b: string): number | null {
  const left = hexBits(a);
  const right = hexBits(b);
  if (left === null || right === null) return null;
  let xor = left ^ right;
  let count = 0;
  const one = BigInt(1);
  while (xor > BigInt(0)) {
    count += Number(xor & one);
    xor = xor >> one;
  }
  return count;
}

export const SIMILAR_PHOTO_DISTANCE = 10;

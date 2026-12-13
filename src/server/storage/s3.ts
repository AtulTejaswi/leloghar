import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * One S3 client for any S3-compatible store.
 * Locally that is SeaweedFS. In production it is Cloudflare R2 or AWS S3.
 * Only environment variables change, never this file.
 */
export const BUCKET = process.env.S3_BUCKET ?? "leloghar-media";

export const s3 = new S3Client({
  region: process.env.S3_REGION ?? "us-east-1",
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
  },
  // Newer SDK versions add a checksum of the (empty) request body to presigned
  // links, which the store then rejects with BadDigest. Only add checksums when
  // the operation requires them.
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

/**
 * A signed upload link. The browser sends the file straight to the bucket,
 * so the file never travels through our server and we never hold a credential.
 * The link dies after a few minutes.
 */
export async function presignUpload(
  key: string,
  contentType: string,
  expiresInSeconds = 300,
): Promise<string> {
  return getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }),
    { expiresIn: expiresInSeconds },
  );
}

export async function putObject(key: string, body: Buffer, contentType: string): Promise<void> {
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
}

export async function getObject(key: string) {
  const out = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  return out;
}

export async function deleteObject(key: string): Promise<void> {
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key })).catch(() => {});
}

/** Used by the setup script and by tests. */
export async function ensureBucket(): Promise<void> {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: BUCKET }));
  }
}

/**
 * Public URL for a stored key. "/api/media" streams through our server, so the
 * bucket stays private. Set S3_PUBLIC_URL to a CDN host in production.
 */
export function mediaUrl(key: string): string {
  const base = (process.env.S3_PUBLIC_URL ?? "/api/media").replace(/\/$/, "");
  return `${base}/${key}`;
}

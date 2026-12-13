import { getObject } from "@/server/storage/s3";

/**
 * Serves a stored photo through our own domain, so the bucket can stay private.
 * Keys are immutable (a new photo gets a new id), so the browser may cache hard.
 */
export async function GET(_request: Request, context: { params: Promise<{ key: string[] }> }) {
  const { key } = await context.params;
  const objectKey = key.join("/");

  // Only listing photos are public. Nothing else in the bucket is served.
  if (!objectKey.startsWith("listings/") || objectKey.includes("..")) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const out = await getObject(objectKey);
    if (!out.Body) return new Response("Not found", { status: 404 });

    const bytes = await out.Body.transformToByteArray();
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": out.ContentType ?? "application/octet-stream",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

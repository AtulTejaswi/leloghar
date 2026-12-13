import "dotenv/config";
import { BUCKET, ensureBucket } from "../src/server/storage/s3";

/** Creates the photo bucket if it does not exist. Safe to run many times. */
async function main() {
  await ensureBucket();
  console.log(`Storage ready: bucket "${BUCKET}" at ${process.env.S3_ENDPOINT}`);
}

main().catch((error) => {
  console.error("Could not prepare storage:", error);
  process.exit(1);
});

#!/usr/bin/env node
/**
 * Expire PUBLISHED listings older than 60 days (LIST-08).
 * Schedule `npm run jobs:daily` instead to also send reminders and saved-search emails.
 */
import "dotenv/config";
import { db } from "../src/server/db";
import { runExpiryJob } from "../src/server/jobs/expiry";

async function main() {
  const now = new Date();
  const result = await runExpiryJob(now);
  console.log(`${result.expired} listings expired at ${now.toISOString()}`);
}

main()
  .catch((error) => {
    console.error("Expiry job failed:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

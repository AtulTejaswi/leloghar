#!/usr/bin/env node
/**
 * Jobs runner.
 *
 * - `tsx scripts/run-jobs.ts` runs the daily work: expire old listings, queue
 *   expiry reminders and saved-search digests, then send due emails.
 * - `tsx scripts/run-jobs.ts --cleanup` runs only the light featured-placement
 *   cleanup. Schedule this every 5-15 minutes; reads never write.
 */
import "dotenv/config";
import { db } from "../src/server/db";
import { runExpiryJob } from "../src/server/jobs/expiry";
import { runDailyEmailJobs } from "../src/server/jobs/run-email-jobs";
import { clearExpiredFeatures } from "../src/server/payments/featured";

async function main() {
  const now = new Date();
  if (process.argv.includes("--cleanup")) {
    const featuresCleared = await clearExpiredFeatures(now);
    console.log(JSON.stringify({ at: now.toISOString(), featuresCleared }, null, 2));
    return;
  }
  const expiry = await runExpiryJob(now);
  const email = await runDailyEmailJobs(now);
  console.log(JSON.stringify({ at: now.toISOString(), expiry, ...email }, null, 2));
}

main()
  .catch((error) => {
    console.error("Job run failed:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

#!/usr/bin/env node
/**
 * Daily job: expire old listings, queue expiry reminders and saved-search
 * digests, then send due emails. Run once a day with a scheduler.
 */
import "dotenv/config";
import { db } from "../src/server/db";
import { runExpiryJob } from "../src/server/jobs/expiry";
import { runDailyEmailJobs } from "../src/server/jobs/run-email-jobs";

async function main() {
  const now = new Date();
  const expiry = await runExpiryJob(now);
  const email = await runDailyEmailJobs(now);
  console.log(JSON.stringify({ at: now.toISOString(), expiry, ...email }, null, 2));
}

main()
  .catch((error) => {
    console.error("Daily job failed:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

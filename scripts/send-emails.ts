#!/usr/bin/env node
/** Sends due outbox emails and retries failed ones. Run every 5 to 15 minutes. */
import "dotenv/config";
import { db } from "../src/server/db";
import { processEmailQueue } from "../src/server/email-outbox";

async function main() {
  const result = await processEmailQueue({ limit: 100 });
  console.log(JSON.stringify(result));
  if (result.failed > 0) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error("Email worker failed:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

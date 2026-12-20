import { processEmailQueue } from "@/server/email-outbox";
import { runExpiryReminderJob } from "./expiry-reminders";
import { runSavedSearchJob } from "./saved-searches";

/** Daily work: queue expiry reminders and saved-search digests, then send due mail. */
export async function runDailyEmailJobs(now = new Date()) {
  const reminders = await runExpiryReminderJob(now);
  const searches = await runSavedSearchJob(now);
  const queue = await processEmailQueue({ now, limit: 200 });
  return { reminders, searches, queue };
}

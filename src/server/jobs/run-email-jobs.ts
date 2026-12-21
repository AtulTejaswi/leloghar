import { processEmailQueue } from "@/server/email-outbox";
import { runAvailabilityJob } from "./availability";
import { runExpiryReminderJob } from "./expiry-reminders";
import { runSavedSearchJob } from "./saved-searches";

/** Daily work: freshness checks, expiry reminders, saved-search digests, then send due mail. */
export async function runDailyEmailJobs(now = new Date()) {
  const availability = await runAvailabilityJob(now);
  const reminders = await runExpiryReminderJob(now);
  const searches = await runSavedSearchJob(now);
  const queue = await processEmailQueue({ now, limit: 200 });
  return { availability, reminders, searches, queue };
}

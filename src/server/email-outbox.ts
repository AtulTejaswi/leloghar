import type { EmailOutbox } from "@prisma/client";
import { appUrl } from "@/lib/app-url";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { sendEmail } from "@/server/email";
import {
  unsubscribeApiUrl,
  unsubscribeLabel,
  unsubscribePageUrl,
  type UnsubscribeScope,
} from "@/server/unsubscribe";

export type EnqueueEmailInput = {
  toEmail: string;
  subject: string;
  text: string;
  kind: "ENQUIRY" | "EXPIRY_REMINDER" | "SAVED_SEARCH" | "AVAILABILITY_CHECK";
  userId?: string | null;
  unsubscribeScope?: UnsubscribeScope | null;
  dedupeKey?: string | null;
  maxAttempts?: number;
};

function isScope(value: string | null): value is UnsubscribeScope {
  return value === "saved-searches" || value === "expiry-reminders" || value === "listing-emails";
}

function withFooter(input: EnqueueEmailInput): string {
  if (!input.userId || !input.unsubscribeScope) return input.text;
  const link = unsubscribePageUrl(input.userId, input.unsubscribeScope);
  return (
    `${input.text.trimEnd()}\n\n---\n` +
    `You get this email because of your ${site.name} account.\n` +
    `Unsubscribe from ${unsubscribeLabel[input.unsubscribeScope]} emails: ${link}\n` +
    `Manage all email settings: ${appUrl()}/account/profile`
  );
}

/**
 * Adds one email to the outbox. If dedupeKey already exists, the old row is
 * returned and nothing new is created.
 */
export async function enqueueEmail(input: EnqueueEmailInput): Promise<EmailOutbox> {
  const text = withFooter(input);

  if (input.dedupeKey) {
    const existing = await db.emailOutbox.findUnique({ where: { dedupeKey: input.dedupeKey } });
    if (existing) return existing;
  }

  try {
    return await db.emailOutbox.create({
      data: {
        toEmail: input.toEmail,
        subject: input.subject,
        text,
        kind: input.kind,
        userId: input.userId ?? null,
        unsubscribeScope: input.unsubscribeScope ?? null,
        dedupeKey: input.dedupeKey ?? null,
        maxAttempts: input.maxAttempts ?? 5,
        nextAttemptAt: new Date(),
      },
    });
  } catch (error) {
    // A parallel worker may have inserted the same dedupe key first.
    if (input.dedupeKey && (error as { code?: string }).code === "P2002") {
      const existing = await db.emailOutbox.findUnique({ where: { dedupeKey: input.dedupeKey } });
      if (existing) return existing;
    }
    throw error;
  }
}

export type QueueResult = { processed: number; sent: number; retried: number; failed: number };

/**
 * Sends emails that are due. Failed rows go back to PENDING with exponential
 * backoff until maxAttempts, then become FAILED. A row is claimed first so two
 * workers do not send the same email.
 */
export async function processEmailQueue(options: { limit?: number; now?: Date } = {}): Promise<QueueResult> {
  const now = options.now ?? new Date();
  const limit = options.limit ?? 50;

  // A crashed worker leaves rows in PROCESSING. Release them after 15 minutes.
  await db.emailOutbox.updateMany({
    where: { status: "PROCESSING", updatedAt: { lt: new Date(now.getTime() - 15 * 60 * 1000) } },
    data: { status: "PENDING", nextAttemptAt: now },
  });

  const due = await db.emailOutbox.findMany({
    where: { status: "PENDING", nextAttemptAt: { lte: now } },
    orderBy: { nextAttemptAt: "asc" },
    take: limit,
  });

  let sent = 0;
  let retried = 0;
  let failed = 0;

  for (const row of due) {
    const claim = await db.emailOutbox.updateMany({
      where: { id: row.id, status: "PENDING" },
      data: { status: "PROCESSING" },
    });
    if (claim.count === 0) continue;

    const scope = isScope(row.unsubscribeScope) ? row.unsubscribeScope : null;
    const headers =
      scope && row.userId
        ? {
            "List-Unsubscribe": `<${unsubscribeApiUrl(row.userId, scope)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          }
        : undefined;

    let result: { ok: boolean; error?: string };
    try {
      result = await sendEmail({
        to: row.toEmail,
        subject: row.subject,
        text: row.text,
        headers,
      });
    } catch (error) {
      result = { ok: false, error: error instanceof Error ? error.message : String(error) };
    }

    const attempts = row.attempts + 1;
    if (result.ok) {
      await db.emailOutbox.update({
        where: { id: row.id },
        data: { status: "SENT", attempts, sentAt: now, lastError: null },
      });
      sent += 1;
      continue;
    }

    const lastError = result.error ?? "Email could not be sent.";
    if (attempts >= row.maxAttempts) {
      await db.emailOutbox.update({
        where: { id: row.id },
        data: { status: "FAILED", attempts, lastError },
      });
      failed += 1;
    } else {
      const delayMinutes = Math.min(360, 5 * 2 ** (attempts - 1));
      await db.emailOutbox.update({
        where: { id: row.id },
        data: {
          status: "PENDING",
          attempts,
          lastError,
          nextAttemptAt: new Date(now.getTime() + delayMinutes * 60 * 1000),
        },
      });
      retried += 1;
    }
  }

  return { processed: sent + retried + failed, sent, retried, failed };
}


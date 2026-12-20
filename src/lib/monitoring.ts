import { headers } from "next/headers";

/**
 * Small logging helpers used by routes and server errors.
 * Logs are JSON lines so a log collector can read them. Every request gets an
 * x-request-id header in src/proxy.ts; route logs include that id.
 * Errors are also posted to ALERT_WEBHOOK_URL (or ERROR_WEBHOOK_URL) with simple
 * deduplication, so one repeated error does not flood the alert channel.
 */

type Meta = Record<string, unknown>;

function serialiseError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  return { message: String(error) };
}

/** Request id set by the proxy. Returns undefined outside a request scope. */
export async function currentRequestId(): Promise<string | undefined> {
  try {
    const list = await headers();
    return list.get("x-request-id") ?? undefined;
  } catch {
    return undefined;
  }
}

export function alertWebhookUrl(): string | undefined {
  return process.env.ALERT_WEBHOOK_URL || process.env.ERROR_WEBHOOK_URL || undefined;
}

const alertWindowMs = 5 * 60 * 1000;
const lastAlerts = new Map<string, number>();

/**
 * Post one alert to the configured webhook. The same kind and message are sent
 * at most once every 5 minutes. A missing or broken webhook never throws.
 */
export async function sendAlert(
  kind: string,
  message: string,
  meta: Meta = {},
): Promise<boolean> {
  const endpoint = alertWebhookUrl();
  if (!endpoint) return false;

  const key = `${kind}:${message}`;
  const now = Date.now();
  const last = lastAlerts.get(key);
  if (last !== undefined && now - last < alertWindowMs) return false;

  lastAlerts.set(key, now);
  if (lastAlerts.size > 100) {
    for (const [entryKey, at] of lastAlerts) {
      if (now - at >= alertWindowMs) lastAlerts.delete(entryKey);
    }
  }

  try {
    await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `[Leloghar] ${message}`,
        kind,
        time: new Date().toISOString(),
        ...meta,
      }),
      signal: AbortSignal.timeout(3000),
    });
    return true;
  } catch {
    // Alerting must not create a second error.
    return false;
  }
}

export async function logError(error: unknown, context: string, meta: Meta = {}): Promise<void> {
  const requestId =
    typeof meta.requestId === "string" ? meta.requestId : await currentRequestId();
  const entry = {
    level: "error",
    time: new Date().toISOString(),
    context,
    error: serialiseError(error),
    ...(requestId ? { requestId } : {}),
    ...meta,
  };
  console.error(JSON.stringify(entry));
  await reportError(error, context, { ...meta, requestId });
}

export async function logRequest(
  method: string,
  url: string,
  status: number,
  durationMs?: number,
  meta: Meta = {},
): Promise<void> {
  const requestId =
    typeof meta.requestId === "string" ? meta.requestId : await currentRequestId();
  console.log(
    JSON.stringify({
      level: "info",
      time: new Date().toISOString(),
      type: "request",
      ...(requestId ? { requestId } : {}),
      method,
      url,
      status,
      durationMs,
      ...meta,
    }),
  );
}

/** Optional error collector. Failure to report never throws into the request. */
export async function reportError(error: unknown, context: string, meta: Meta = {}): Promise<void> {
  const requestId =
    typeof meta.requestId === "string" ? meta.requestId : await currentRequestId();
  const serialised = serialiseError(error);
  await sendAlert("error", `${context}: ${serialised.message}`, {
    context,
    error: serialised,
    ...(requestId ? { requestId } : {}),
    ...meta,
  });
}

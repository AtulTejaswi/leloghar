/**
 * Small logging helpers used by routes and server errors.
 * Logs are JSON lines so a log collector can read them. If ERROR_WEBHOOK_URL is
 * set, errors are also posted there (Slack, Sentry bridge, or another collector).
 */

type Meta = Record<string, unknown>;

function serialiseError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  return { message: String(error) };
}

export function logError(error: unknown, context: string, meta: Meta = {}): void {
  const entry = {
    level: "error",
    time: new Date().toISOString(),
    context,
    error: serialiseError(error),
    ...meta,
  };
  console.error(JSON.stringify(entry));
}

export function logRequest(
  method: string,
  url: string,
  status: number,
  durationMs?: number,
  meta: Meta = {},
): void {
  console.log(
    JSON.stringify({
      level: "info",
      time: new Date().toISOString(),
      type: "request",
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
  const endpoint = process.env.ERROR_WEBHOOK_URL;
  if (!endpoint) return;
  try {
    await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        context,
        error: serialiseError(error),
        time: new Date().toISOString(),
        ...meta,
      }),
    });
  } catch {
    // Reporting must not create a second error.
  }
}

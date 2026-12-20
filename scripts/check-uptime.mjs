#!/usr/bin/env node
/**
 * Uptime check for the public health endpoint.
 *
 *   UPTIME_URL=https://example.com/api/health npm run check:uptime
 *
 * It calls /api/health, expects HTTP 200 and status "ok" with the database ok.
 * It retries a few times, then posts one alert to ALERT_WEBHOOK_URL (or
 * ERROR_WEBHOOK_URL) when the site is still down. Exit code 1 means down.
 */
const url =
  process.argv[2] ||
  process.env.UPTIME_URL ||
  process.env.SMOKE_BASE_URL ||
  "http://127.0.0.1:3000/api/health";
const timeoutMs = Number(process.env.UPTIME_TIMEOUT_MS || 8000);
const attempts = Math.max(1, Number(process.env.UPTIME_ATTEMPTS || 3));
const delayMs = Number(process.env.UPTIME_RETRY_DELAY_MS || 5000);

const webhook = process.env.ALERT_WEBHOOK_URL || process.env.ERROR_WEBHOOK_URL || "";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendAlert(message, meta) {
  if (!webhook) return;
  try {
    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `[Leloghar] ${message}`,
        kind: "uptime",
        time: new Date().toISOString(),
        ...meta,
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    console.error(`Could not send alert: ${error.message}`);
  }
}

async function checkOnce() {
  const started = Date.now();
  try {
    const response = await fetch(url, {
      headers: { "user-agent": "leloghar-uptime" },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latencyMs = Date.now() - started;
    let body = null;
    try {
      body = await response.json();
    } catch {
      // The body is checked below; a non-JSON body fails the check.
    }
    const ok =
      response.status === 200 &&
      body?.status === "ok" &&
      body?.checks?.database?.status === "ok";
    return {
      ok,
      status: response.status,
      latencyMs,
      detail: ok ? "healthy" : `status=${response.status} bodyStatus=${body?.status ?? "invalid"}`,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      detail: error.message,
    };
  }
}

async function main() {
  let last = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    last = await checkOnce();
    if (last.ok) {
      console.log(
        JSON.stringify({
          level: "info",
          type: "uptime",
          url,
          status: last.status,
          latencyMs: last.latencyMs,
          attempts: attempt,
          time: new Date().toISOString(),
        }),
      );
      return;
    }
    console.error(
      `Uptime check failed (attempt ${attempt}/${attempts}): ${last.detail} (${last.latencyMs} ms)`,
    );
    if (attempt < attempts) await sleep(delayMs);
  }

  const message = `Uptime check failed for ${url}: ${last.detail}`;
  console.error(message);
  await sendAlert(message, {
    url,
    status: last.status,
    latencyMs: last.latencyMs,
    attempts,
  });
  process.exitCode = 1;
}

main().catch(async (error) => {
  const message = `Uptime checker crashed: ${error.message}`;
  console.error(message);
  await sendAlert(message, { url });
  process.exitCode = 1;
});

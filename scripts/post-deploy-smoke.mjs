#!/usr/bin/env node
/**
 * Read-only smoke check for a deployed site. It creates no database rows, so it
 * is safe to point at production.
 *
 *   SMOKE_BASE_URL=https://example.com npm run smoke:post
 *
 * It waits for /api/health to become ready (up to 24 tries, 10 seconds apart),
 * checks public pages, security headers and the x-request-id header, and posts
 * one alert to ALERT_WEBHOOK_URL (or ERROR_WEBHOOK_URL) on failure.
 */
const base = (process.env.SMOKE_BASE_URL || process.env.POST_DEPLOY_URL || "").replace(/\/+$/, "");
if (!base) {
  console.error("Set SMOKE_BASE_URL (or POST_DEPLOY_URL) to the deployed site URL.");
  process.exit(1);
}

const attempts = Math.max(1, Number(process.env.POST_DEPLOY_ATTEMPTS || 24));
const delayMs = Number(process.env.POST_DEPLOY_DELAY_MS || 10_000);
const timeoutMs = Number(process.env.POST_DEPLOY_TIMEOUT_MS || 10_000);
const webhook = process.env.ALERT_WEBHOOK_URL || process.env.ERROR_WEBHOOK_URL || "";

const passed = [];
const failures = [];

function ok(name, detail = "") {
  passed.push(name);
  console.log(`  ok   ${name}${detail ? ` — ${detail}` : ""}`);
}

function bad(name, detail) {
  failures.push(`${name} — ${detail}`);
  console.log(`  FAIL ${name} — ${detail}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request(path, options = {}) {
  return fetch(`${base}${path}`, {
    redirect: options.redirect ?? "follow",
    headers: { "user-agent": "leloghar-post-deploy", ...(options.headers ?? {}) },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function waitForHealth() {
  let lastDetail = "no response";
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await request("/api/health");
      const body = await response.json().catch(() => null);
      if (
        response.status === 200 &&
        body?.status === "ok" &&
        body?.checks?.database?.status === "ok"
      ) {
        return response;
      }
      lastDetail = `HTTP ${response.status}, status=${body?.status ?? "invalid"}`;
    } catch (error) {
      lastDetail = error.message;
    }
    if (attempt < attempts) {
      console.log(`Waiting for ${base}/api/health (${attempt}/${attempts}): ${lastDetail}`);
      await sleep(delayMs);
    }
  }
  throw new Error(`Health check did not become ready: ${lastDetail}`);
}

async function sendAlert(message, meta) {
  if (!webhook) return;
  try {
    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `[Leloghar] ${message}`,
        kind: "post-deploy",
        time: new Date().toISOString(),
        ...meta,
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    console.error(`Could not send alert: ${error.message}`);
  }
}

async function checkPage(name, path, status, text) {
  try {
    const response = await request(path);
    if (response.status !== status) {
      return bad(name, `expected ${status}, got ${response.status}`);
    }
    if (text) {
      const body = await response.text();
      if (!body.includes(text)) return bad(name, `missing "${text}"`);
    } else {
      await response.arrayBuffer();
    }
    ok(name);
  } catch (error) {
    bad(name, error.message);
  }
}

async function main() {
  console.log(`Post-deploy smoke check for ${base}`);
  const health = await waitForHealth();
  ok("health endpoint");

  const requestId = health.headers.get("x-request-id");
  if (requestId) ok("health x-request-id", requestId);
  else bad("health x-request-id", "header is missing");

  const noStore = health.headers.get("cache-control");
  if (noStore === "no-store") ok("health cache-control no-store");
  else bad("health cache-control", `got ${noStore ?? "missing"}`);

  try {
    const response = await request("/");
    const body = await response.text();
    if (response.status !== 200) bad("home page", `expected 200, got ${response.status}`);
    else if (!body.includes("Leloghar")) bad("home page", 'missing "Leloghar"');
    else ok("home page");

    const csp = response.headers.get("content-security-policy");
    if (csp?.includes("default-src 'self'")) ok("CSP header");
    else bad("CSP header", "missing or unexpected");
    if (response.headers.get("x-content-type-options") === "nosniff") ok("nosniff header");
    else bad("nosniff header", "missing");
    if (response.headers.get("x-frame-options") === "DENY") ok("frame deny header");
    else bad("frame deny header", "missing");
    if (response.headers.get("x-request-id")) ok("page x-request-id");
    else bad("page x-request-id", "header is missing");
  } catch (error) {
    bad("home page", error.message);
  }

  await checkPage("search page", "/search?type=buy", 200, "Homes for sale");
  await checkPage("privacy page", "/privacy", 200, "Privacy notice");
  await checkPage("unknown property is 404", "/property/does-not-exist", 404);

  console.log(`\n${passed.length} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    const message = `Post-deploy smoke failed for ${base}: ${failures.length} check(s) failed`;
    console.error(`\nFailures:\n- ${failures.join("\n- ")}`);
    await sendAlert(message, { url: base, failures });
    process.exitCode = 1;
    return;
  }
  console.log(`Post-deploy smoke passed for ${base}`);
}

main().catch(async (error) => {
  const message = `Post-deploy smoke crashed for ${base}: ${error.message}`;
  console.error(message);
  await sendAlert(message, { url: base });
  process.exitCode = 1;
});

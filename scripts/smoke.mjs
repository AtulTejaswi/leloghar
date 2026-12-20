#!/usr/bin/env node
/**
 * End-to-end smoke check for the public site.
 *
 *   npm run build && npm run smoke
 *
 * It starts the production server on port 3100 when SMOKE_BASE_URL is not set,
 * makes one temporary published listing in the database, checks real HTTP
 * responses, then deletes the temporary rows and stops the server.
 *
 * It is not a replacement for the unit tests: it checks the pages a person
 * actually opens, including cookies, redirects and 404s.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const PORT = 3100;
const base = process.env.SMOKE_BASE_URL ?? `http://127.0.0.1:${PORT}`;
const startServer = !process.env.SMOKE_BASE_URL;

let server = null;
let prisma = null;
let passed = 0;
const failures = [];

function ok(name) {
  passed += 1;
  console.log(`  ok   ${name}`);
}

function bad(name, detail) {
  failures.push(`${name} — ${detail}`);
  console.log(`  FAIL ${name} — ${detail}`);
}

async function get(path) {
  return fetch(`${base}${path}`, {
    redirect: "manual",
    headers: { "user-agent": "leloghar-smoke" },
  });
}

async function expectPage(name, path, expectedStatus, expectedText) {
  try {
    const response = await get(path);
    if (response.status !== expectedStatus) {
      return bad(name, `expected ${expectedStatus}, got ${response.status}`);
    }
    if (expectedText) {
      const body = await response.text();
      if (!body.includes(expectedText)) {
        return bad(name, `page does not contain "${expectedText}"`);
      }
    }
    ok(name);
  } catch (error) {
    bad(name, String(error));
  }
}

async function waitForServer() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(base);
      if (response.status < 500) return;
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`The server at ${base} did not answer within 60 seconds.`);
}

async function main() {
  if (startServer) {
    if (!existsSync(".next/BUILD_ID")) {
      throw new Error("No production build. Run: npm run build");
    }
    console.log(`Starting next start on port ${PORT} ...`);
    server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"],
      {
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, NODE_ENV: "production" },
      },
    );
    server.stdout.on("data", () => {});
    server.stderr.on("data", (chunk) => process.stderr.write(chunk));
    await waitForServer();
  }

  const { PrismaClient } = await import("@prisma/client");
  prisma = new PrismaClient();

  const stamp = Date.now();
  const owner = await prisma.user.create({
    data: {
      name: "Smoke Test Owner",
      email: `smoke-${stamp}@example.com`,
      passwordHash: "not-a-real-hash",
      role: "OWNER",
    },
  });
  const listing = await prisma.listing.create({
    data: {
      ownerId: owner.id,
      transactionType: "BUY",
      title: "Smoke test two bedroom flat in Kothrud",
      description:
        "A temporary listing made by npm run smoke. It is deleted at the end of the run, so nobody sees it.",
      price: 8_500_000,
      areaValue: 950,
      areaType: "CARPET",
      areaUnit: "SQ_FT",
      bedrooms: 2,
      status: "PUBLISHED",
      publishedAt: new Date(),
    },
  });

  try {
    console.log("\nPublic pages");
    await expectPage("health", "/api/health", 200, '"status":"ok"');
    await expectPage("home", "/", 200, "Newest listings");
    await expectPage("search, buy", "/search?type=buy", 200, "Homes for sale in Pune");
    await expectPage("search, rent", "/search?type=rent", 200, "Homes for rent in Pune");
    await expectPage("search, bedrooms filter", "/search?type=rent&bedrooms=2", 200, "BHK");
    await expectPage("search, price sort", "/search?type=buy&sort=price_asc", 200, "Price: low to high");
    await expectPage("search, page 2", "/search?type=buy&page=2", 200, "Homes for sale in Pune");
    await expectPage("search, empty state", "/search?type=buy&minPrice=999999999", 200, "No homes");
    await expectPage("property page", `/property/${listing.id}`, 200, "Smoke test two bedroom flat");
    await expectPage("property page, report form", `/property/${listing.id}`, 200, "Report this listing");
    await expectPage("property page, share button", `/property/${listing.id}`, 200, "Share");
    await expectPage("property page, photo link", `/property/${listing.id}?photo=0`, 200, "Smoke test");
    await expectPage("unknown property", "/property/does-not-exist", 404);

    console.log("\nPolicy pages");
    await expectPage("privacy notice", "/privacy", 200, "Privacy notice");
    await expectPage("terms of use", "/terms", 200, "Terms of use");
    await expectPage("listing policy", "/listing-policy", 200, "Listing policy");
    await expectPage("grievance page", "/grievance", 200, "Grievance and complaints");
    await expectPage("design system", "/design", 200, "Design");

    console.log("\nAccess control");
    for (const [label, path] of [
      ["admin area", "/admin"],
      ["owner dashboard", "/dashboard/listings"],
      ["account profile", "/account/profile"],
    ]) {
      try {
        const response = await get(path);
        const location = response.headers.get("location") ?? "";
        if ([302, 303, 307, 308].includes(response.status) && location.includes("/login")) {
          ok(`${label} sends a guest to login`);
        } else {
          bad(`${label} sends a guest to login`, `got ${response.status} to ${location || "nowhere"}`);
        }
      } catch (error) {
        bad(`${label} sends a guest to login`, String(error));
      }
    }

    console.log("\nOther");
    try {
      const response = await get("/api/media/missing-key-full.webp");
      if (response.status === 404) ok("missing photo is 404");
      else bad("missing photo is 404", `got ${response.status}`);
    } catch (error) {
      bad("missing photo is 404", String(error));
    }

    // A listing with no city is not in the launch city, so search must hide it.
    try {
      const response = await get("/search?type=buy");
      const body = await response.text();
      if (body.includes(listing.id)) bad("unlisted city is hidden from search", "the id is on the page");
      else ok("unlisted city is hidden from search");
    } catch (error) {
      bad("unlisted city is hidden from search", String(error));
    }
  } finally {
    await prisma.listing.deleteMany({ where: { ownerId: owner.id } });
    await prisma.user.deleteMany({ where: { id: owner.id } });
    await prisma.$disconnect();
    if (server) server.kill();
  }

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    console.error("\nFailures:");
    for (const failure of failures) console.error(`- ${failure}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`\nSmoke check stopped: ${error.message}`);
  if (server) server.kill();
  process.exitCode = 1;
});

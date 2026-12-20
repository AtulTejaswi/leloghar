import { defineConfig, devices } from "@playwright/test";

// CI runs the dev server. A local machine uses the production build unless
// PW_USE_DEV=1 is set, so the check never fights another dev server in the folder.
const useDevServer = Boolean(process.env.CI) || process.env.PW_USE_DEV === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // One worker: the browser tests share one test database row for favorites.
  workers: 1,
  reporter: [["html", { open: "never" }], ["list"]],
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],
  webServer: {
    command: useDevServer
      ? "npm run dev -- -H 127.0.0.1 -p 3000"
      : "npm run start -- -H 127.0.0.1 -p 3000",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});

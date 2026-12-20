import { test, expect } from "@playwright/test";
import { readFixtures } from "./helpers";

test("property detail page loads", async ({ page }) => {
  const f = readFixtures();
  await page.goto(`/property/${f.listingId}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(f.listingTitle);
  await expect(page.getByRole("heading", { name: "Key facts" })).toBeVisible();
});

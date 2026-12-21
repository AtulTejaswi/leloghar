import { test, expect } from "@playwright/test";
import { readFixtures } from "./helpers";

test("search flow works end to end", async ({ page }) => {
  const f = readFixtures();
  await page.goto("/search?type=buy");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Homes for sale in Pune");
  await expect(page.getByText(f.listingTitle).filter({ visible: true }).first()).toBeVisible();

  // Free-text search with an inline BHK token.
  await page.getByLabel("Keyword, locality or society").fill("kothrud 2bhk");
  await page.getByRole("button", { name: /^search$/i }).click();
  await expect(page).toHaveURL(/q=kothrud/i);
  await expect(page.getByText(f.listingTitle).filter({ visible: true }).first()).toBeVisible();

  // Multi-select locality filter.
  const desktop = (page.viewportSize()?.width ?? 1280) >= 1024;
  const prefix = desktop ? "d" : "m";
  if (!desktop) await page.getByRole("button", { name: /filters/i }).click();
  await page.locator(`#${prefix}-loc-kothrud`).locator("xpath=ancestor::details[1]/summary").click();
  await page.locator(`#${prefix}-loc-kothrud`).check();
  await expect(page).toHaveURL(/locality=kothrud/);
  await expect(page.getByText(f.listingTitle).filter({ visible: true }).first()).toBeVisible();

  // Map view loads the Leaflet region with the matching pin.
  await page.getByRole("link", { name: "Map view" }).click();
  await expect(page).toHaveURL(/view=map/);
  await expect(page.getByRole("region", { name: "Map of matching homes" })).toBeVisible();
});

import { test, expect } from "@playwright/test";
import { readFixtures } from "./helpers";

test("search flow works end to end", async ({ page }) => {
  const f = readFixtures();
  await page.goto("/search?type=buy");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Homes for sale in Pune");
  await expect(page.getByText(f.listingTitle).filter({ visible: true }).first()).toBeVisible();

  const desktop = (page.viewportSize()?.width ?? 1280) >= 1024;
  if (desktop) {
    await page.selectOption("#d-locality", "kothrud");
  } else {
    await page.getByRole("button", { name: /filters/i }).click();
    await page.selectOption("#m-locality", "kothrud");
  }
  await expect(page).toHaveURL(/locality=kothrud/);
  await expect(page.getByText(f.listingTitle).filter({ visible: true }).first()).toBeVisible();
});

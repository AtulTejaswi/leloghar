import { test, expect } from "@playwright/test";
import { readFixtures } from "./helpers";

test("home page loads and shows listings", async ({ page }) => {
  const f = readFixtures();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Pune");
  await expect(page.getByRole("button", { name: /^search$/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Newest listings" })).toBeVisible();
  await expect(page.getByText(f.listingTitle).first()).toBeVisible();
});

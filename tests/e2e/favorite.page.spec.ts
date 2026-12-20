import { test, expect } from "@playwright/test";
import { readFixtures, signIn } from "./helpers";

test("favorite toggle works", async ({ page }) => {
  const f = readFixtures();
  await signIn(page);
  await page.goto(`/property/${f.listingId}`);

  const saveButton = page.getByRole("button", { name: "Save this home" });
  const removeButton = page.getByRole("button", { name: "Remove from saved homes" });
  const toggleDone = () =>
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/favorites") &&
        response.request().method() === "POST" &&
        response.ok(),
    );

  // Start from a known state when another project already saved this home.
  if (await removeButton.isVisible()) {
    const removed = toggleDone();
    await removeButton.click();
    await removed;
    await expect(saveButton).toBeVisible();
  }

  const saved = toggleDone();
  await saveButton.click();
  await saved;
  await expect(removeButton).toBeVisible();

  await page.goto("/account/favorites");
  await expect(page.getByText(f.listingTitle).filter({ visible: true }).first()).toBeVisible();
});

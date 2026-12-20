import { test, expect } from "@playwright/test";
import { signIn } from "./helpers";

test("login and dashboard access", async ({ page }) => {
  await signIn(page, "/dashboard/listings");
  await expect(page).toHaveURL(/\/dashboard\/listings/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

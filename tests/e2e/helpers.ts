import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

export type E2EFixtures = {
  userId: string;
  userEmail: string;
  password: string;
  listingId: string;
  listingTitle: string;
};

export function readFixtures(): E2EFixtures {
  return JSON.parse(
    readFileSync(path.join(process.cwd(), "tests", "e2e", ".fixtures.json"), "utf8"),
  ) as E2EFixtures;
}

/** Signs in through the real login form. */
export async function signIn(page: Page, next?: string) {
  const f = readFixtures();
  const url = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
  await page.goto(url);
  await page.getByLabel("Email or mobile number").fill(f.userEmail);
  await page.getByLabel("Password").fill(f.password);
  await page.getByRole("button", { name: /log in/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

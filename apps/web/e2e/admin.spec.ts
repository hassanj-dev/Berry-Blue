import { expect, test } from "@playwright/test";

// The admin app runs separately (for example http://localhost:3001).
const ADMIN = process.env.E2E_ADMIN_URL;
const EMAIL = process.env.E2E_ADMIN_EMAIL;
const PASSWORD = process.env.E2E_ADMIN_PASSWORD;

test.skip(!ADMIN, "Set E2E_ADMIN_URL to run the admin tests");

test("admin login rejects a wrong password", async ({ page }) => {
  await page.goto(`${ADMIN}/login`);
  await page.fill('input[name="email"]', "nobody@example.com");
  await page.fill('input[name="password"]', "wrong-password-123");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
});

test("admin can log in", async ({ page }) => {
  test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD");
  await page.goto(`${ADMIN}/login`);
  await page.fill('input[name="email"]', EMAIL ?? "");
  await page.fill('input[name="password"]', PASSWORD ?? "");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page).not.toHaveURL(/\/login/);
});

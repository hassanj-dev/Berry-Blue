import { expect, test } from "@playwright/test";
import { prepare } from "./helpers";

test.beforeEach(async ({ page }) => {
  await prepare(page, { cookieAnswered: false });
});

const banner = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Cookie preferences" });

test("reject all saves the choice and the banner stays away @mobile", async ({ page }) => {
  await page.goto("/");
  await expect(banner(page)).toBeVisible();
  await banner(page).getByRole("button", { name: "Reject all" }).click();
  await expect(banner(page)).toBeHidden();

  const stored = await page.evaluate(() => localStorage.getItem("cookie-consent"));
  expect(JSON.parse(stored ?? "{}")).toMatchObject({ analytics: false, ads: false });

  await page.reload();
  await expect(banner(page)).toBeHidden();
});

test("accept all saves ads and analytics as allowed", async ({ page }) => {
  await page.goto("/");
  await banner(page).getByRole("button", { name: "Accept all" }).click();
  const stored = await page.evaluate(() => localStorage.getItem("cookie-consent"));
  expect(JSON.parse(stored ?? "{}")).toMatchObject({ analytics: true, ads: true });
});

test("footer link opens the cookie settings again", async ({ page }) => {
  await page.goto("/");
  await banner(page).getByRole("button", { name: "Reject all" }).click();
  await expect(banner(page)).toBeHidden();

  await page.getByRole("button", { name: "Cookie settings" }).click();
  await expect(banner(page).getByRole("button", { name: "Save choices" })).toBeVisible();
});

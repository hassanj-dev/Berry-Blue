import { expect, test } from "@playwright/test";
import { prepare } from "./helpers";

test.beforeEach(async ({ page }) => {
  await prepare(page);
});

test("homepage loads with game cards @mobile", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/BerryBlue/);
  await expect(page.locator('a[href^="/game/"]').first()).toBeVisible();
});

test("games list page shows cards", async ({ page }) => {
  await page.goto("/games");
  await expect(page.locator("article.game-card").first()).toBeVisible();
});

test("a game card opens the game page @mobile", async ({ page }) => {
  await page.goto("/");
  const link = page.locator('a[href^="/game/"]').first();
  const href = await link.getAttribute("href");
  expect(href).toBeTruthy();
  await link.click();
  await expect(page).toHaveURL((url) => url.pathname === href);
  await expect(page.getByRole("button", { name: /play/i }).first()).toBeVisible();
  // The game itself only loads after Play is pressed.
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("health route answers ok", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ ok: true });
});

test("security headers are set", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'self'");
});

import { expect, test } from "@playwright/test";
import { prepare } from "./helpers";

test.beforeEach(async ({ page }) => {
  await prepare(page);
});

test("favorite can be added, survives a reload, and removed", async ({ page }) => {
  await page.goto("/");
  const card = page.locator("article.game-card").first();
  await card.hover();
  const heart = card.locator("button.card-fav");

  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  const again = page.locator("article.game-card").first().locator("button.card-fav");
  await expect(again).toHaveAttribute("aria-pressed", "true");

  await page.locator("article.game-card").first().hover();
  await again.click();
  await expect(again).toHaveAttribute("aria-pressed", "false");
});

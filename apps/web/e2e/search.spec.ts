import { expect, test } from "@playwright/test";
import { prepare } from "./helpers";

// A word that matches at least one game title in the catalog. Change it with E2E_SEARCH_TERM.
const TERM = process.env.E2E_SEARCH_TERM ?? "gem";

test.beforeEach(async ({ page }) => {
  await prepare(page);
});

test("search suggestions appear and open a game", async ({ page }) => {
  await page.goto("/");
  const box = page.locator('form[role="search"] input[name="q"]:visible').first();
  const option = page.getByRole("listbox").getByRole("option").first();

  // Typing before the page finished loading is ignored, so try again until the list shows up.
  await expect(async () => {
    await box.fill("");
    await box.fill(TERM);
    await expect(option).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 30_000 });

  await option.click();
  await expect(page).toHaveURL(/\/game\//);
});

test("pressing Enter opens the search results page", async ({ page }) => {
  await page.goto("/");
  const box = page.locator('form[role="search"] input[name="q"]:visible').first();
  await box.fill(TERM);
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=/);
});

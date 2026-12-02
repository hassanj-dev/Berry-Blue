import { expect, test } from "@playwright/test";
import { prepare, WRITES } from "./helpers";

test.beforeEach(async ({ page }) => {
  await prepare(page);
});

test("contact form will not send an empty form", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator('input[name="name"]:invalid')).toHaveCount(1);
  await expect(page).toHaveURL(/\/contact/);
});

test("report panel opens, shows the text box for Other, and closes", async ({ page }) => {
  await page.goto("/");
  await page.locator('a[href^="/game/"]').first().click();

  const flag = page
    .locator("button[aria-expanded]")
    .filter({ has: page.locator("svg[class*='flag']") });
  const dialog = page.getByRole("dialog");

  // Click again only if the panel is still closed (the page may not have been ready the first time).
  await expect(async () => {
    if (!(await dialog.isVisible())) await flag.click();
    await expect(dialog).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });

  await dialog.locator('input[name="report-reason"]').last().check();
  await expect(dialog.locator("textarea")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test.describe("saves to the real database (E2E_WRITE=1 only)", () => {
  test.skip(!WRITES, "Set E2E_WRITE=1 to run tests that write data");

  test("contact form sends a message", async ({ page }) => {
    await page.goto("/contact");
    await page.fill('input[name="name"]', "E2E Test");
    await page.fill('input[name="email"]', "e2e-test@example.com");
    await page.fill('textarea[name="message"]', "Automated test message, please ignore.");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Message sent")).toBeVisible();
  });

  test("a vote can be given and taken back", async ({ page }) => {
    await page.goto("/");
    await page.locator('a[href^="/game/"]').first().click();
    const like = page
      .locator("button[aria-pressed]")
      .filter({ has: page.locator("svg[class*='thumbs-up']") });

    await expect(async () => {
      if ((await like.getAttribute("aria-pressed")) !== "true") await like.click();
      await expect(like).toHaveAttribute("aria-pressed", "true", { timeout: 2000 });
    }).toPass({ timeout: 30_000 });

    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "false");
  });
});

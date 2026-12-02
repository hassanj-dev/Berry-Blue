import type { Page } from "@playwright/test";

// Tests that save data to the real database only run with E2E_WRITE=1.
export const WRITES = process.env.E2E_WRITE === "1";

export async function prepare(page: Page, options: { cookieAnswered?: boolean } = {}) {
  // No ads from the database during tests: a popup would cover the page.
  await page.route("**/api/ads", (route) => route.fulfill({ json: { ads: [] } }));

  if (options.cookieAnswered === false) return;
  // Pretend the visitor already answered the cookie banner (ads and analytics rejected).
  await page.addInitScript(() => {
    try {
      localStorage.setItem(
        "cookie-consent",
        JSON.stringify({ v: 1, analytics: false, ads: false, at: Date.now() }),
      );
    } catch {
      // storage blocked: the banner simply stays visible
    }
  });
}

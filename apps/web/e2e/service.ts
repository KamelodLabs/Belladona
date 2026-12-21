import type { Page } from "@playwright/test";
export async function enableAgent(page: Page) {
  await page.route("**/api/agent/status", (route) =>
    route.fulfill({ json: { available: true } }),
  );
}

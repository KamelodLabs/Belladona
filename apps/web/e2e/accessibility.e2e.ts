import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
for (const route of [
  "assistant",
  "cases",
  "cases/exp0",
  "studio",
  "studio/doc0",
  "library",
  "reviews/new",
  "calendar",
  "p/invalid",
]) {
  test("accesibilidad " + route, async ({ page }) => {
    await page.goto("/" + route);
    await page
      .locator(
        route === "studio/doc0"
          ? ".tiptap"
          : route === "p/invalid"
            ? ".portal"
            : "header h1",
      )
      .first()
      .waitFor();
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      violations.map((v) => [
        v.id,
        v.nodes.map((n) => n.target.join(" ")).slice(0, 4),
        v.nodes[0].failureSummary,
      ]),
    ).toEqual([]);
  });
}

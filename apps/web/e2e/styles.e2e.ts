import { test, expect } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

test("un estilo almacenado no admite propiedades arbitrarias", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".canvas .tiptap");
  await ed.waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    db.items.find((i) => i.id === "doc0")!.json = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          attrs: { spacing: "1;display:none" },
          content: [
            {
              type: "text",
              text: "Visible",
              marks: [
                {
                  type: "legalStyle",
                  attrs: {
                    fontFamily: "Arial;display:none",
                    fontSize: "1200pt",
                    color: "transparent",
                  },
                },
              ],
            },
          ],
        },
      ],
    };
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await expect(ed.getByText("Visible")).toBeVisible();
  await expect(ed.getByText("Visible")).toHaveCSS("font-size", "16px");
});

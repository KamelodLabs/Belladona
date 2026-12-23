import { documentMenu } from "./studio";
import { test, expect, type Page } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";
import { defaultPaper } from "../src/features/overview/paper";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function views(page: Page) {
  await documentMenu(page, "Vista de páginas");
  await expect(page.locator(".viewOptions")).toBeInViewport({ ratio: 1 });
}
test("el zoom mantiene la fuente, las coordenadas y la edición al volver de la vista previa", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  const sheet = page.locator(".canvas .sheet");
  await editor.press("Control+End");
  // The sheet is the designed 680 until paper is asked for.
  expect((await sheet.boundingBox())!.width).toBeCloseTo(680, 0);
  await views(page);
  await button(page, "Papel").click();
  const initial = await editor.boundingBox();
  const font = await editor.evaluate((e) => getComputedStyle(e).fontSize);
  expect(
    Math.abs((await sheet.boundingBox())!.width - (210 * 96) / 25.4),
  ).toBeLessThan(2);
  await views(page);
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      path: ".cache/views-menu.png",
      animations: "disabled",
    });
  await button(page, "125 %").click();
  await expect
    .poll(async () => (await editor.boundingBox())!.width / initial!.width)
    .toBeCloseTo(1.25, 1);
  await expect(editor).toHaveCSS("font-size", font);
  await editor.press("Control+End");
  await editor.press("Enter");
  await page.keyboard.type("@");
  await expect(page.getByRole("listbox")).toBeInViewport();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Backspace");
  await page.keyboard.type("/");
  const prompt = page.getByLabel("Instrucción de redacción");
  await expect(prompt).toBeFocused();
  await expect(prompt).toBeInViewport({ ratio: 1 });
  await button(page, "Cancelar").click();
  await editor.press("Control+End");
  await page.keyboard.insertText("Uno tres");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
  const content = await editor.innerHTML();
  await views(page);
  await button(page, "Una página").click();
  const dialog = page.getByRole("dialog", { name: "Vista previa de páginas" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editor).toBeFocused();
  expect(await editor.innerHTML()).toBe(content);
  await page.keyboard.insertText("dos ");
  await expect(editor).toContainText("Uno dos tres");
  await views(page);
  await button(page, "Ajustar al ancho").click();
  await expect
    .poll(() =>
      page.locator(".canvas").evaluate((e) => e.scrollWidth - e.clientWidth),
    )
    .toBeLessThan(2);
});
for (const width of [1440, 390])
  test(
    "el pliego conserva párrafos, filas y saltos a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await page.goto("/studio/doc0");
      const editor = page.locator(".sheet .tiptap");
      await editor.waitFor();
      await page.evaluate(
        ({ key, p }) => {
          const db = JSON.parse(localStorage.getItem(key)!) as DB;
          const d = db.items.find((x) => x.id === "doc0")!;
          const paragraph = (text: string) => ({
            type: "paragraph",
            content: [{ type: "text", text }],
          });
          d.paper = p;
          d.json = {
            type: "doc",
            content: [
              {
                type: "heading",
                attrs: { level: 1 },
                content: [{ type: "text", text: "Convenio de servicios" }],
              },
              paragraph("Cláusula de confidencialidad. ".repeat(22)),
              { type: "pageBreak" },
              paragraph("Comienza la segunda página."),
              {
                type: "table",
                content: Array.from({ length: 64 }, (_, i) => ({
                  type: "tableRow",
                  content: [
                    {
                      type: "tableCell",
                      content: [paragraph("Partida " + (i + 1))],
                    },
                    {
                      type: "tableCell",
                      content: [
                        paragraph(
                          i === 42
                            ? "Condiciones ".repeat(750)
                            : "Servicios jurídicos",
                        ),
                      ],
                    },
                  ],
                })),
              },
              paragraph("Conforme a los términos del acuerdo. ".repeat(120)),
              paragraph("X".repeat(2500)),
              paragraph("Firma final"),
            ],
          };
          localStorage.setItem(key, JSON.stringify(db));
        },
        {
          key: dataKey,
          p: {
            ...defaultPaper,
            header: "Torres Legal",
            footer: "Reservado",
            numbering: "right" as const,
            left: 30,
          },
        },
      );
      await page.reload();
      await expect(editor).toContainText("Firma final");
      await views(page);
      await button(page, "Varias páginas").click();
      const dialog = page.getByRole("dialog", {
        name: "Vista previa de páginas",
      });
      const flow = dialog.locator(".pageFlow");
      await expect(flow.locator("tr")).toHaveCount(64);
      await expect(dialog.getByText("Torres Legal").first()).toBeInViewport();
      await expect(dialog.getByText("Reservado").first()).toBeInViewport();
      const part = flow.getByText("Comienza la segunda página.");
      await expect(part).toBeInViewport();
      const first = await flow.locator("h1").boundingBox();
      expect((await part.boundingBox())!.x).toBeGreaterThan(
        first!.x + first!.width,
      );
      const footer = dialog.locator(".pageFoot").first();
      const lines = await flow.evaluate((el) =>
        Array.from(el.querySelectorAll("p")).flatMap((e) =>
          [...e.getClientRects()].map((r) => r.bottom),
        ),
      );
      expect(Math.max(...lines)).toBeLessThan((await footer.boundingBox())!.y);
      if (process.env.STUDIO_SCREENSHOTS === "1")
        await page.screenshot({
          path: ".cache/views-" + width + ".png",
          animations: "disabled",
        });
      await button(page, "Página siguiente").click();
      await expect(flow.locator("h1")).not.toBeInViewport();
      await page.keyboard.press("End");
      await expect(flow.getByText("Firma final")).toBeInViewport();
      await expect(button(page, "Página siguiente")).toBeDisabled();
      await page.keyboard.press("Home");
      await expect(flow.locator("h1")).toBeInViewport();
      await dialog.getByRole("button", { name: "Una página" }).click();
      await expect(part).not.toBeInViewport();
      await button(page, "Página siguiente").click();
      await expect(part).toBeInViewport();
      await button(page, "Ampliar").click();
      await expect(part).toBeInViewport();
      await button(page, "Ajustar a la ventana").click();
      if (process.env.STUDIO_SCREENSHOTS === "1")
        await page.screenshot({
          path: ".cache/views-single-" + width + ".png",
          animations: "disabled",
        });
      await button(page, "Volver al documento").click();
      await expect(editor.locator("tr")).toHaveCount(64);
      await views(page);
      await button(page, "Sin páginas").click();
      await expect(editor).toHaveAttribute("contenteditable", "true");
      expect(
        await page
          .locator(".canvas")
          .evaluate((e) => e.scrollWidth - e.clientWidth),
      ).toBeLessThan(2);
    },
  );

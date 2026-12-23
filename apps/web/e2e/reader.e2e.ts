import { test, expect, type Page } from "@playwright/test";
import { type DB, dataKey } from "../src/features/overview/model";
import { openPanel } from "./studio";

const click = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();
async function rich(page: Page) {
  await page.goto("/library");
  await page.locator(".files").waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    const doc = db.items.find((d) => d.id === "doc0")!;
    const p = (text: string) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    });
    doc.json = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Acta de entrega" }],
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Texto importante",
              marks: [{ type: "bold" }],
            },
          ],
        },
        {
          type: "bulletList",
          content: [{ type: "listItem", content: [p("Entrega inicial")] }],
        },
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                { type: "tableCell", content: [p("Primera cláusula")] },
                { type: "tableCell", content: [p("Monto")] },
              ],
            },
          ],
        },
        { type: "image", attrs: { src: "https://reader.invalid/test.png" } },
        {
          type: "image",
          attrs: {
            src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWRkAAAAASUVORK5CYII=",
            width: 4000,
            alt: "Firma",
          },
        },
        ...Array.from({ length: 52 }, (_, i) =>
          p(
            "Cláusula " +
              (i + 1) +
              ". El plazo de entrega será de treinta días naturales.",
          ),
        ),
        p("Folio " + "X".repeat(200)),
      ],
    };
    doc.notes = [{ from: 1, to: 5, quote: "Acta", body: "Comentario interno" }];
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
}
for (const width of [1440, 390])
  test(
    "lector enriquecido con un solo desplazamiento a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 840 });
      let requests = 0;
      await page.route("https://reader.invalid/**", (route) => {
        requests++;
        return route.abort();
      });
      await rich(page);
      const trigger = page
        .locator(".files .start")
        .filter({ hasText: "Contrato de suministro.docx" })
        .first();
      await trigger.click();
      const reader = page.locator("dialog .readerPaper");
      await expect(page.locator("dialog .readerControls")).toContainText(
        "EXP-2026/0418",
      );
      await expect(page.locator("dialog .readerControls")).not.toContainText(
        "Contrato de suministro",
      );
      await expect(reader.locator("h1")).toHaveText("Acta de entrega");
      await expect(reader.locator("strong")).toHaveText("Texto importante");
      await expect(reader.locator("li")).toContainText("Entrega inicial");
      await expect(reader.locator("td")).toHaveCount(2);
      await expect(reader.locator("img")).toHaveCount(1);
      await expect(reader).not.toContainText("Comentario interno");
      await expect(reader.locator("[contenteditable=true]")).toHaveCount(0);
      expect((await reader.boundingBox())!.width).toBeGreaterThan(
        width === 390 ? 320 : 650,
      );
      if (process.env.STUDIO_SCREENSHOTS === "1")
        await page.screenshot({
          animations: "disabled",
          path: ".cache/legal-reader-" + width + ".png",
        });
      await click(page, "Acercar");
      expect(
        await reader.evaluate(
          (el) =>
            el.scrollHeight <= el.clientHeight + 1 &&
            el.scrollWidth <= el.clientWidth + 1,
        ),
      ).toBe(true);
      await reader.getByText(/Folio X/).scrollIntoViewIfNeeded();
      await expect(reader.getByText(/Folio X/)).toBeInViewport();
      await expect(
        page.getByRole("button", { name: "Cerrar", exact: true }),
      ).toBeInViewport();
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      expect(requests).toBe(0);
    },
  );
test("ampliar una referencia conserva el borrador y devuelve el foco", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.press("Control+End");
  await page.keyboard.type(" Anotación solo local");
  await openPanel(page, "Fuentes");
  await page.getByRole("button", { name: /^Anexo/ }).click();
  const expand = page.getByRole("button", { name: "Ampliar lectura" });
  await expand.click();
  await expect(page.locator("dialog .readerPaper")).toBeVisible();
  const reference = page.getByRole("dialog", {
    name: "Anexo de condiciones.docx",
  });
  await expect(reference).toContainText("Renovación por convenio escrito.");
  await expect(reference).not.toContainText("Anotación solo local");
  await page.keyboard.press("Escape");
  await expect(expand).toBeFocused();
  await expect(ed).toContainText("Anotación solo local");
});
test("la cita usa la captura exacta, no el texto actual ni una versión posterior", async ({
  page,
}) => {
  await page.goto("/assistant/exp0");
  await page
    .getByLabel("Consulta", { exact: true })
    .fill("¿Cómo funciona la renovación?");
  await click(page, "Enviar");
  await expect(page.locator(".messages .cite")).toBeVisible();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    const doc = db.items.find((d) => d.id === "doc0")!;
    doc.text = "Versión nueva confidencial";
    doc.versions?.push({
      at: Date.now(),
      name: "Otro corte",
      text: "Otro corte confidencial",
    });
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await page.locator(".messages .cite").click();
  const capture = page.locator(".sourceReader .readerPaper");
  await expect(capture.locator("mark")).toContainText("renovación");
  await expect(capture).toContainText("30 días");
  await expect(capture).not.toContainText("confidencial");
});

test("el portal no consulta el documento activo al leer una copia publicada", async ({
  page,
}) => {
  await page.goto("/cases/exp0/summary?share=new");
  await click(page, "Crear enlace");
  await page.locator(".checklist button").first().click();
  await page.locator("dialog .primary").click();
  const link = await page
    .getByLabel("Enlace", { exact: true })
    .first()
    .inputValue();
  const published = await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    const copy = db.items.find((d) => d.kind === "share")!.copies![0];
    const live = db.items.find((d) => d.id === copy.id)!;
    live.text = "Cuerpo reservado";
    live.json = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Nota privada" }],
        },
      ],
    };
    localStorage.setItem(key, JSON.stringify(db));
    return copy.text!;
  }, dataKey);
  await page.goto(link);
  await page.locator("summary").click();
  const reader = page.locator(".readerPaper");
  await expect(reader).toContainText(published.split("\n")[0]);
  await expect(reader).not.toContainText(/Cuerpo reservado|Nota privada/);
  await expect(
    page.getByRole("button", { name: /Editar en Estudio/ }),
  ).toHaveCount(0);
});
test("la matriz permite consultar la captura analizada sin perder la celda", async ({
  page,
}) => {
  await page.goto("/reviews/new");
  await page.locator("input[name=name]").fill("Revisión de lectura");
  await page.locator(".checklist button").first().click();
  await click(page, "Crear revisión");
  await click(page, "Ejecutar");
  await expect(page.locator(".cell").first()).toContainText("doce meses");
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    db.items.find((d) => d.id === "doc0")!.text = "Nueva redacción";
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await page.locator(".cell").first().click();
  await click(page, "Ver fuente completa");
  await expect(page.locator("dialog .readerPaper")).toContainText("doce meses");
  await expect(page.locator("dialog .readerPaper")).not.toContainText(
    "Nueva redacción",
  );
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Ver fuente completa" }),
  ).toBeFocused();
});

test("la vista PDF conserva el archivo local original", async ({ page }) => {
  const printer = await page.context().newPage();
  await printer.setContent("<p>Convenio confirmatorio</p>");
  const buffer = await printer.pdf();
  await printer.close();
  await page.goto("/library");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "prueba.pdf", mimeType: "application/pdf", buffer });
  await page.locator(".files .start").filter({ hasText: "prueba.pdf" }).click();
  await expect(page.locator("dialog iframe")).toHaveAttribute("src", /^blob:/);
  const download = page.waitForEvent("download");
  await click(page, "Descargar original");
  expect(
    await (
      await import("node:fs/promises")
    ).readFile(await (await download).path()),
  ).toEqual(buffer);
});

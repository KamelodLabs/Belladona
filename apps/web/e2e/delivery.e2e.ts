import { expect, test } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

test("la cabecera ocupa una sola fila y descarga sin selector de paneles", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".sheet .tiptap").waitFor();
  const header = page.locator("header");
  await expect(header.locator(".toolbar")).toBeVisible();
  await expect(page.getByLabel("Panel lateral")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Revisar", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Descargar", exact: true }).click();
  const menu = page.locator(".editorMenu:popover-open");
  await expect(menu.getByText("Word (.docx)")).toBeVisible();
  await expect(menu.getByRole("button", { name: /JSON/i })).toHaveCount(0);
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-delivery.png",
    });
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.print = "requested";
    };
  });
  await menu.getByText("Imprimir o guardar PDF").click();
  await expect(page.locator("body")).toHaveAttribute("data-print", "requested");
  await expect(page.locator(".inspector")).toHaveCount(0);
});
test("el explorador importa originales en el asunto y consulta sin cambiar de documento", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.getByLabel("Explorador", { exact: true }).click();
  const explorer = page.locator(".explorer");
  const name =
    "Convenio de colaboración para la prestación de servicios jurídicos.txt";
  await explorer.locator("input[type=file]").setInputFiles({
    name,
    mimeType: "text/plain",
    buffer: Buffer.from("Texto de referencia"),
  });
  await expect(explorer.getByText(name, { exact: true })).toBeVisible();
  await expect(
    explorer.getByText("Contrato de suministro.docx", { exact: true }),
  ).toHaveCount(0);
  await expect(explorer.getByText(/Sucesión/)).toHaveCount(0);
  const reference = explorer.getByRole("button", {
    name: "Consultar documento: " + name,
  });
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-explorer.png",
    });
  await reference.click();
  await expect(page.locator(".inspector")).toContainText("Texto de referencia");
  await expect(page.getByLabel("Documento fuente")).toHaveCount(0);
  await expect(page).toHaveURL(/studio\/doc0$/);
  await page.getByLabel("Cerrar panel").click();
  await page.getByLabel("Explorador", { exact: true }).click();
  await explorer.getByText(name, { exact: true }).click();
  await page.getByRole("button", { name: "Descargar", exact: true }).click();
  const original = page.waitForEvent("download");
  await page.getByText("Descargar original", { exact: true }).click();
  expect((await original).suggestedFilename()).toBe(name);
});
test("el índice salta al título exacto incluso si se repite", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".sheet .tiptap").waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    const h = {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "Acuerdos" }],
    };
    db.items.find((i) => i.id === "doc0")!.json = {
      type: "doc",
      content: [
        h,
        {
          type: "paragraph",
          content: [{ type: "text", text: "Texto entre ambos" }],
        },
        h,
      ],
    };
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await page.getByLabel("Explorador", { exact: true }).click();
  const targets = page
    .locator(".explorer")
    .getByRole("button", { name: "Acuerdos" });
  await expect(targets).toHaveCount(2);
  await targets.last().click();
  await expect(page.locator(".sheet .tiptap")).toBeFocused();
  expect(
    await page
      .locator(".sheet h2")
      .last()
      .evaluate((h) => h.contains(getSelection()?.anchorNode || null)),
  ).toBe(true);
});

test("la Biblioteca ofrece formatos finales sin abrir una vista previa al desplegar Avanzado", async ({
  page,
}) => {
  await page.goto("/library");
  const doc = page
    .locator(".file")
    .filter({ hasText: "Contrato de suministro.docx" })
    .first();
  await doc.getByRole("button", { name: "Descargar", exact: true }).click();
  const menu = page.locator(".editorMenu:popover-open");
  await expect(menu.getByText("Word (.docx)")).toBeVisible();
  await expect(menu.getByRole("button", { name: /json/i })).toHaveCount(0);
  await menu.locator("summary").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(menu.getByText("Copia editable (.json)")).toBeVisible();
  await menu.getByRole("link", { name: /imprimir o guardar PDF/ }).click();
  await expect(page).toHaveURL(/studio\/doc0$/);
});

test("las acciones de entrega y edición no se superponen al cambiar de ancho", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".sheet .tiptap").waitFor();
  for (const width of [320, 390, 768, 901, 1081, 1280, 1440]) {
    await page.setViewportSize({ width, height: 820 });
    const header = page.locator("header");
    expect(
      await header.evaluate((el) => el.scrollWidth <= el.clientWidth),
      String(width),
    ).toBe(true);
    const controls = header.locator(":is(button,select):visible");
    expect(
      await controls.evaluateAll((els) =>
        els
          .filter((el) => {
            const { left, top, width, height } = el.getBoundingClientRect();
            return !el.contains(
              document.elementFromPoint(left + width / 2, top + height / 2),
            );
          })
          .map((el) => el.getAttribute("aria-label")),
      ),
      String(width),
    ).toEqual([]);
    if (width > 900)
      expect((await header.boundingBox())!.height, String(width)).toBeLessThan(
        70,
      );
  }
});

test("el PDF A4 deja margen para imprimir sin controles ni doble sangría", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".sheet .tiptap h1").waitFor();
  await page.getByLabel("Explorador", { exact: true }).click();
  const data = await page.pdf({
    format: "A4",
    path:
      process.env.STUDIO_SCREENSHOTS === "1"
        ? ".cache/legal-print.pdf"
        : undefined,
  });
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdf.getDocument({ data: new Uint8Array(data) });
  try {
    const doc = await task.promise;
    expect(doc.numPages).toBe(1);
    const sheet = await doc.getPage(1);
    const { items } = await sheet.getTextContent();
    const lines = items.flatMap((item) =>
      "str" in item && item.str.trim() ? [item] : [],
    );
    const text = lines.map((line) => line.str).join(" ");
    expect(text).toContain("Contrato de suministro");
    expect(text).toContain("Las partes firmaron");
    expect(text).not.toMatch(
      /Insertar|Explorador|Zoom|Agente|Biblioteca|\.docx/,
    );
    // Coordinates are in points from the lower left, measured at the baseline.
    const mm = 25.4 / 72;
    const left = Math.min(...lines.map((line) => line.transform[4])) * mm;
    const top = (sheet.view[3] - lines[0].transform[5] - lines[0].height) * mm;
    for (const margin of [left, top]) {
      expect(margin).toBeGreaterThan(18);
      expect(margin).toBeLessThan(25);
    }
  } finally {
    await task.destroy();
  }
});

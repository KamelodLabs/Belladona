import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import { expect, test } from "@playwright/test";
for (const width of [1440, 390]) {
  test(
    "formato contractual reversible y persistente a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/studio/doc0");
      const ed = page.locator(".sheet .tiptap");
      await expect(ed).toBeVisible();
      const before = await ed.innerText();
      if (width < 1360) await page.locator(".mobileFormat").click();
      const pane = page.locator(".formatDesk");
      await pane.locator("summary").click();
      await expect(pane.locator("details")).toContainText("6 encabezados");
      await pane.getByText("Aplicar al documento").click();
      await expect(ed.locator("h2")).toHaveCount(6);
      await expect(ed.locator("p").first()).toHaveCSS("text-align", "justify");
      if (width < 1360) await pane.getByLabel("Cerrar formato").click();
      await ed.press("Control+z");
      await expect(ed.locator("h2")).toHaveCount(0);
      await expect(ed).toHaveText(before, { useInnerText: true });
      await ed.press("Control+Shift+z");
      await expect(ed.locator("h2")).toHaveCount(6);
      await page.reload();
      await expect(ed.locator("h2")).toHaveCount(6);
      await expect(ed.locator("h2").nth(2)).toHaveText("TERCERA. Renovación");
    },
  );
}
test("el agente lateral deja libre la página y preserva la consulta", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.getByLabel("Abrir agente", { exact: true }).click();
  await expect(page.locator(".formatDesk")).not.toBeVisible();
  const agent = page.locator(".studioAgent");
  const canvas = page.locator(".canvas");
  await expect
    .poll(async () => {
      const c = (await canvas.boundingBox())!,
        a = (await agent.boundingBox())!;
      return c.x + c.width - a.x;
    })
    .toBeLessThanOrEqual(1);
  await agent.getByText("Busca fechas y plazos").click();
  await expect(agent.getByLabel("Consulta", { exact: true })).toHaveValue(
    "Busca fechas y plazos",
  );
  await agent.getByLabel("Minimizar agente").click();
  await expect(page.locator(".formatDesk")).toBeVisible();
  await expect(agent.getByLabel("Consulta", { exact: true })).toHaveValue(
    "Busca fechas y plazos",
  );
});
test("el formato del contrato conserva listas, tablas, citas y negritas", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.press("Control+End");
  await ed.press("Enter");
  await ed.evaluate((el) => {
    const data = new DataTransfer();
    data.setData(
      "text/html",
      "<p><strong>Importe</strong> pendiente</p><blockquote><p>Cita literal</p></blockquote><ul><li>Obligación</li></ul><table><tbody><tr><td>Precio</td><td>200</td></tr></tbody></table>",
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  const nested = ed.locator("blockquote,ul,table");
  await expect(nested).toHaveCount(3);
  const html = () =>
    nested.evaluateAll((nodes) => nodes.map((n) => n.outerHTML));
  const before = await html();
  await page.locator(".contractStyle summary").click();
  await page.locator(".contractStyle button").click();
  await expect(ed.locator("h2")).toHaveCount(6);
  expect(await html()).toEqual(before);
  await expect(ed.locator("strong")).toContainText("Importe");
});

test("el DOCX conserva las seis cláusulas y el formato del cuerpo", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".contractStyle summary").click();
  await page.locator(".contractStyle button").click();
  await expect(page.locator(".sheet h2")).toHaveCount(6);
  await page.getByRole("button", { name: "Descargar", exact: true }).click();
  const result = page.waitForEvent("download");
  await page.getByText("Word (.docx)", { exact: true }).click();
  const xml = strFromU8(
    unzipSync(await readFile(await (await result).path()))["word/document.xml"],
  );
  expect(xml.match(/w:pStyle w:val="Heading2"/g)).toHaveLength(6);
  expect(xml.match(/w:jc w:val="both"/g)).toHaveLength(6);
  expect(xml.match(/w:line="360"/g)).toHaveLength(6);
  expect(xml).toContain("TERCERA. Renovación");
});

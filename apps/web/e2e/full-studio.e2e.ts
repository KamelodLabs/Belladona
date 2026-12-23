import { test, expect } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { readFile } from "node:fs/promises";
import {
  currentClause,
  goToClause,
  inspector,
  openOutline,
  openPanel,
  runCommand,
  openTools,
} from "./studio";
for (const width of [1440, 390]) {
  test(
    "de la mesa de Estudio al archivo entregado " + width,
    async ({ page }) => {
      test.setTimeout(60000);
      await page.setViewportSize({ width, height: 900 });
      const click = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      await page.goto("/studio/exp0");
      await click("Vista previa de Contrato de suministro.docx");
      await expect(page.locator(".studioPreview")).toContainText("Renovación");
      await click("Abrir documento");
      const ed = page.locator(".sheet .tiptap");
      await ed.press("Control+End");
      await page.keyboard.type(" @clien");
      await page.keyboard.press("Enter");
      await openPanel(page, "Campos");
      await page.locator(".fieldGroup button").first().click();
      await page.getByLabel("Valor del campo").fill("Cliente de prueba");
      await click("Aplicar a todo el documento");
      await expect(ed.locator("[data-field]")).toHaveText("Cliente de prueba");
      const panel = await openPanel(page, "Fuentes del expediente");
      await panel.getByText("Anexo de condiciones.docx").click();
      await expect(panel).toContainText("convenio escrito");
      await click("Cerrar panel");
      await openPanel(page, "Versiones");
      await page.getByLabel("Nombre de la versión").fill("Para firma");
      await click("Guardar instantánea");
      await expect(inspector(page)).toContainText("Para firma");
      await openPanel(page, "Entrega");
      await click("Vista previa de impresión");
      await expect(page.locator(".pageDialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await openPanel(page, "Entrega");
      const download = page.waitForEvent("download");
      await click("Guardar en Word");
      const bytes = await readFile(await (await download).path());
      expect(strFromU8(unzipSync(bytes)["word/document.xml"])).toContain(
        "Cliente de prueba",
      );
      await click("Leer antes de entregar");
      await expect(ed).toHaveAttribute("contenteditable", "false");
      await openPanel(page, "Entrega");
      await click("Volver a la edición");
      await expect(ed).toHaveAttribute("contenteditable", "true");
    },
  );
}

test("los datos de la plantilla y la vista del borrador se corresponden", async ({
  page,
}) => {
  await page.goto("/templates");
  await page.getByRole("link", { name: /Escrito inicial/ }).click();
  const client = page.getByLabel("cliente", { exact: true });
  const occurrences = page.locator(
    ".assemblyPaper [data-reader-field=cliente]",
  );
  await occurrences.last().click();
  await expect(client).toBeFocused();
  await client.fill("Persona de prueba");
  await expect(occurrences).toHaveText([
    "Persona de prueba",
    "Persona de prueba",
  ]);
  await expect(page.locator(".assemblyProgress")).toContainText(
    "1 de 4 completos",
  );
});
test("recuperar un hilo desde el teclado y la paleta de comandos", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.press("Control+End");
  await page.keyboard.press("Shift+Home");
  await page.keyboard.press("Control+Alt+m");
  const box = page.getByLabel("Nuevo comentario");
  await box.fill("Confirmar fecha de firma");
  await box.press("Control+Enter");
  await page.getByRole("button", { name: "Cerrar panel" }).click();
  await ed.press("Control+Home");
  await runCommand(page, "Ver comentarios");
  await page.locator(".thread").getByText("Confirmar fecha de firma").click();
  await expect(page.locator(".thread")).toContainText(
    "Confirmar fecha de firma",
  );
  await expect(ed.locator("[data-thread]").first()).toContainText("firmaron");
});
for (const width of [1440, 390]) {
  test(
    "navegar la hoja y comentar un importe desde el inspector " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/studio/doc0");
      await goToClause(page, /TERCERA/);
      expect(await currentClause(page)).toContain("TERCERA");
      await (await openOutline(page)).getByLabel("Sección siguiente").click();
      expect(await currentClause(page)).toContain("CUARTA");
      await openTools(page);
      await page.getByRole("button", { name: "Cifras y plazos" }).click();
      const clause = page
        .locator(".scanList article")
        .filter({ hasText: "12 %" });
      await clause.getByText("Comentar fragmento").click();
      const note = page.getByLabel("Nuevo comentario");
      await note.fill("Confirmar porcentaje");
      await note.press("Control+Enter");
      await expect(page.locator(".sheet [data-thread]").first()).toContainText(
        "12 %",
      );
    },
  );
}
for (const width of [390, 1440]) {
  test(
    "el agente alterna entre la consulta y el pasaje sin perder el borrador " +
      width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/studio/doc0");
      await goToClause(page, /TERCERA/);
      const q = page.getByLabel("Consulta", { exact: true });
      await q.fill("Contrastar el aviso");
      const agent = page.locator(".studioAgent");
      await agent
        .getByRole("button", { name: "Fragmento", exact: true })
        .click();
      await expect(agent.locator("blockquote")).toContainText("30 días");
      await agent.getByLabel("Párrafo siguiente").click();
      await expect(agent.locator("blockquote")).toContainText("12 %");
      await agent
        .getByRole("button", { name: "Consulta", exact: true })
        .click();
      await expect(q).toHaveValue("Contrastar el aviso");
      await agent.getByLabel("Minimizar agente").click();
      expect(await currentClause(page)).toContain("CUARTA");
    },
  );
}
test("el agente explica cómo empezar en una hoja vacía", async ({ page }) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.press("Control+a");
  await ed.press("Backspace");
  await page.getByLabel("Abrir agente", { exact: true }).click();
  await page.getByRole("button", { name: "Fragmento", exact: true }).click();
  await expect(page.locator(".passageWorkspace")).toContainText(
    "Escribe un párrafo",
  );
  await expect(page.locator(".passageWorkspace button")).toHaveCount(0);
});

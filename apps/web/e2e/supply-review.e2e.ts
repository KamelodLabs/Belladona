import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { dataKey } from "../src/features/overview/model";
import { openPanel, saveWord } from "./studio";

for (const width of [1440, 390]) {
  test(
    "revisa suministro, recupera el borrador y entrega sin notas a " + width,
    async ({ page }) => {
      test.setTimeout(60000);
      await page.setViewportSize({ width, height: 844 });
      const click = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      await page.goto("/studio/doc0");
      const editor = page.locator(".sheet .tiptap");
      await expect(editor.locator("h1")).toHaveText("Contrato de suministro");
      await editor.getByText(/La renovación será automática/).click();
      await openPanel(page, "Fuentes del expediente");
      await page
        .getByRole("button", { name: "Anexo de condiciones.docx", exact: true })
        .click();
      await expect(page.locator(".ed-panel")).toContainText(
        "Renovación por convenio escrito.",
      );
      await click("Cerrar panel");
      await expect(page).toHaveURL(/studio\/doc0$/);

      await editor.press("Control+End");
      await page.keyboard.press("Enter");
      await page.keyboard.type("Fecha de aviso: @fecha");
      await expect(
        page.getByRole("listbox", { name: "Campos disponibles" }),
      ).toBeVisible();
      await page.keyboard.press("Enter");
      const date = editor.locator("[data-field]");
      await expect(date).toHaveText(/\d+ de .+ de \d{4}/);
      const writtenDate = await date.innerText();
      await editor.press("Control+End");
      await page.keyboard.press("Enter");
      await page.keyboard.type("/");
      const prompt = page.getByLabel("Instrucción de redacción");
      const clause = "Aviso expreso de 30 días.";
      await prompt.fill("Escribe: " + clause);
      await prompt.press("Control+Enter");
      await expect(editor).not.toContainText(clause);
      await page.evaluate(
        ({ key, clause }) => {
          const write = Storage.prototype.setItem;
          Storage.prototype.setItem = function (k, value) {
            if (k === key && value.includes(clause)) {
              Storage.prototype.setItem = write;
              throw new DOMException("Sin espacio", "QuotaExceededError");
            }
            write.call(this, k, value);
          };
        },
        { key: dataKey, clause },
      );
      await page.getByText("Aplicar propuesta").click();
      const status = page.getByRole("status", { name: "Estado de guardado" });
      await expect(status).toHaveText("Sin guardar");
      await expect(editor).toContainText(clause);
      await click("Reintentar guardado");
      await expect(status).toHaveText("Guardado");
      await page.reload();
      await expect(editor.getByText(clause, { exact: true })).toHaveCount(1);
      await expect(date).toHaveText(writtenDate);

      await editor.press("Control+End");
      await page.keyboard.press("Shift+Home");
      await page.keyboard.press("Control+Alt+m");
      const comment = page.getByLabel("Nuevo comentario");
      const privateNote = "Confirmar alcance con la socia";
      await comment.fill(privateNote);
      await comment.press("Control+Enter");
      await expect(page.locator(".thread")).toContainText(privateNote);
      await expect(editor.locator("[data-thread]")).toHaveText(clause);
      await click("Cerrar panel");
      await openPanel(page, "Versiones");
      await page
        .getByLabel("Nombre de la versión")
        .fill("Revisión del cliente");
      await click("Guardar instantánea");
      await expect(page.locator(".timeline")).toContainText(
        "Revisión del cliente",
      );
      await click("Comparar v1");
      await page.getByLabel("Versión de destino").selectOption("1");
      const changes = page.getByRole("region", { name: "Cambios de texto" });
      await expect(changes.locator("del").first()).toContainText("60");
      await expect(changes).toContainText("Aviso expreso");
      await click("Volver al historial");
      for (const version of [1, 3]) {
        await click("Leer v" + version);
        await click("Restaurar");
        await click("Confirmar");
        if (version === 1) {
          await expect(editor).toContainText("60 días");
          await expect(editor).not.toContainText(clause);
          await page.reload();
          await openPanel(page, "Versiones");
        }
      }
      await expect(editor).toContainText(clause);
      await expect(date).toHaveText(writtenDate);
      await page.reload();
      await expect(editor).toContainText(clause);
      const download = await saveWord(page);
      const zip = unzipSync(await readFile(await (await download).path()));
      const xml = strFromU8(zip["word/document.xml"]);
      expect(xml).toContain(clause);
      expect(xml).toContain(writtenDate);
      for (const part of Object.keys(zip).filter((p) => p.endsWith(".xml")))
        expect(strFromU8(zip[part])).not.toContain(privateNote);

      const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const task = pdf.getDocument({
        data: new Uint8Array(await page.pdf({ preferCSSPageSize: true })),
      });
      try {
        const doc = await task.promise;
        const lines: string[] = [];
        for (let n = 1; n <= doc.numPages; n++) {
          const sheet = await doc.getPage(n);
          const { items } = await sheet.getTextContent();
          for (const item of items) if ("str" in item) lines.push(item.str);
        }
        const text = lines.join(" ").replace(/\s+/g, " ");
        expect(text).toContain(clause);
        expect(text).toContain(writtenDate);
        expect(text).not.toContain(privateNote);
      } finally {
        await task.destroy();
      }
      const close = page.getByRole("button", { name: "Cerrar panel" });
      if (await close.isVisible()) await close.click();
      await page.getByRole("button", { name: "Volver" }).click();
      await expect(page).toHaveURL(/\/cases\/exp0$/);
    },
  );
}

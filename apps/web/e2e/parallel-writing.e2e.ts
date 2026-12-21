import { test, expect } from "@playwright/test";
for (const width of [390, 1440])
  test("redacción paralela " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 844 });
    await p.goto("/");
    const click = (name: string) =>
      p.getByRole("button", { name, exact: true }).click();
    await click("Analizar");
    const query = p.getByLabel("Consulta", { exact: true });
    await expect(query).toBeFocused();
    await p.getByLabel("Alcance de la consulta").selectOption("exp0");
    await query.fill("¿Cómo funciona la renovación?");
    await click("Enviar");
    await click("Redactar en paralelo");
    const text = p.getByLabel("Texto del borrador");
    await expect(text).toHaveValue(/30 días/);
    await p.getByText("Insertar cita del documento").click();
    await p.locator(".sheetQuotes button").first().click();
    await expect(text).toHaveValue(/Contrato de suministro.docx, versión 2/);
    await text.fill("Nota de negociación");
    if (width === 1440) {
      const slider = p.getByLabel("Ancho del borrador");
      await slider.press("ArrowRight");
      await expect(slider).toHaveValue("49");
    }
    await p.reload();
    await expect(text).toHaveValue("Nota de negociación");
    await click("Volver al chat");
    await click("Retomar borrador");
    await expect(text).toHaveValue("Nota de negociación");
    await click("Volver al chat");
    await click("Añadir al borrador");
    await expect(text).toHaveValue(/Nota de negociación\n\n[\s\S]*30 días/);
    await p.getByLabel("Título del borrador").fill("Minuta de prueba");
    await click("Guardar y abrir en Estudio");
    await expect(p.locator(".tiptap").first()).toContainText(
      "Nota de negociación",
    );
  });

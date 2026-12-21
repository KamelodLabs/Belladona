import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
for (const width of [390, 1440]) {
  test("jornada por contacto, anexo y regreso " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/today");
    const q = page.getByPlaceholder("Buscar asunto, folio o contacto");
    await q.fill("contacto0@example.test");
    const desk = page.locator(".dayFocus");
    await expect(desk).toContainText("EXP-2026/0418");
    await expect(desk).toContainText("Contestar vista");
    await expect(
      desk.getByRole("button", { name: "Ejecuciones" }),
    ).toBeInViewport({ ratio: 0.99 });
    await desk.getByRole("button", { name: "Documentos" }).click();
    await expect(desk).not.toContainText("Inventario de bienes");
    await desk.getByText("Anexo de condiciones.docx").click();
    await expect(page.locator(".sheet .tiptap")).toContainText(
      "convenio escrito",
    );
    await page.goBack();
    await expect(q).toHaveValue("contacto0@example.test");
    await expect(desk).toContainText("Anexo de condiciones");
    await q.fill("inexistente-xyz");
    await expect(desk).toHaveCount(0);
    await q.press("Escape");
    await expect(page.locator(".matterList>button")).toHaveCount(5);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
  });
}
test("agente con fuente elegida del asunto", async ({ page }) => {
  await page.goto("/assistant");
  await page.getByLabel("Alcance de la consulta").selectOption("exp0");
  await page.locator(".sourceShelf summary").click();
  await expect(page.locator(".sourceShelf input")).toHaveCount(2);
  await page
    .getByLabel(/Contrato de suministro.docx/)
    .first()
    .check();
  await page
    .getByLabel("Consulta", { exact: true })
    .fill("¿Cómo funciona la renovación?");
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(page.locator(".messages")).toContainText("30 días");
});
test("elegir fecha filtra sin abrir un registro ni arrastrar", async ({
  page,
}) => {
  await page.goto("/calendar");
  const dates = page.locator(".dateRail button");
  await dates.first().click();
  await expect(page.locator("main")).toContainText("Audiencia de herederos");
  await expect(page.locator("main")).not.toContainText(
    "Contestar vista sobre pericial",
  );
  await dates.nth(1).click();
  await expect(page.locator("main")).toContainText(
    "Contestar vista sobre pericial",
  );
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.getByText("Quitar día").click();
  await expect(page.locator("main")).toContainText("Audiencia de herederos");
});
test("vista del destinatario previa al enlace, sin código ni contenido privado", async ({
  page,
}) => {
  await page.goto("/cases/exp0/shared");
  await page.getByRole("button", { name: "Crear enlace" }).click();
  const form = page.locator("dialog form");
  await form.locator(".checklist button").first().click();
  await form.locator("[name=pin]").fill("7319");
  await form.locator("[name=upload]").check();
  await form.locator("[name=request]").fill("Anexo firmado");
  await form.locator("[name=form]").selectOption({ label: "Datos del asunto" });
  await form.getByText("Vista del cliente antes de compartir").click();
  const preview = form.locator(".clientProof");
  await expect(preview).toContainText("Anexo firmado");
  await expect(preview).toContainText("¿Qué sucedió?");
  await expect(preview).not.toContainText("7319");
  await expect(preview.locator("details")).toHaveCount(1);
  await form.locator("[name=recipient]").fill("Persona de prueba");
  await expect(preview).toHaveCount(0);
});
test("cuestionario conserva respuestas independientes al alternar asuntos", async ({
  page,
}) => {
  await page.goto("/forms");
  await page.locator(".directCard a").first().click();
  const scope = page.locator(".columns select").first();
  const first = page.locator("textarea[name=x0]");
  await scope.selectOption("exp0");
  await first.fill("Dato reservado de prueba");
  await expect(page.locator(".formProof")).toContainText(
    "Dato reservado de prueba",
  );
  await scope.selectOption("exp1");
  await expect(first).toHaveValue("");
  await expect(page.locator(".formProof")).not.toContainText("Dato reservado");
  await scope.selectOption("exp0");
  await expect(first).toHaveValue("Dato reservado de prueba");
});
test("recuperar la etapa de un flujo después de recargar", async ({ page }) => {
  await page.goto("/flows");
  await page.locator(".directCard a").first().click();
  const active = page.locator(".flowPath [aria-current=step]");
  await expect(active).toContainText("Resumir expediente");
  await page.getByText("Completar paso", { exact: true }).click();
  await page.reload();
  await expect(active).toContainText("Revisar contrato");
  await page.getByText("Reabrir paso anterior").click();
  await expect(active).toContainText("Resumir expediente");
});
test("buscar biblioteca por folio y contrastar el resultado en el lector", async ({
  page,
}) => {
  await page.goto("/library");
  const input = page.locator("section .find input");
  await input.fill("EXP-2026/0418");
  await expect(page.locator(".file")).toHaveCount(2);
  await page.getByLabel("Orden de archivos").selectOption("Nombre");
  await expect(page.locator(".file").first()).toContainText(
    "Anexo de condiciones",
  );
  await input.fill("convenio escrito");
  await expect(page.locator(".file .matchLine")).toContainText("Renovación");
  await page.locator(".file .grow").first().click();
  await expect(page.locator("dialog")).toContainText("convenio escrito");
});
import { dataKey, type DB } from "../src/features/overview/model";
test("una ejecución con una fuente retirada queda en pausa hasta recuperarla", async ({
  page,
}) => {
  await page.goto("/today");
  await expect(page.locator(".dayFocus")).toBeVisible();
  async function prepare(removed: boolean) {
    await page.evaluate(
      ({ key, removed }) => {
        const db = JSON.parse(localStorage.getItem(key)!) as DB;
        db.items.find((d) => d.id === "doc0")!.trash = removed;
        if (removed)
          db.prefs.agentJobs = JSON.stringify([
            {
              id: "prueba",
              goal: "Inspeccionar anexos",
              matter: "exp0",
              ids: ["doc0"],
              next: "2020-01-01T10:00",
              repeat: "Una vez",
            },
          ]);
        localStorage.setItem(key, JSON.stringify(db));
      },
      { key: dataKey, removed },
    );
    await page.reload();
    await page.getByPlaceholder("Buscar asunto, folio o contacto").fill("0418");
    await page
      .getByRole("button", { name: "Ejecuciones", exact: true })
      .click();
  }
  await prepare(true);
  const card = page.locator(".dayFocus .actionBox");
  await expect(card).toContainText("En pausa");
  await expect(card).toContainText("Faltan fuentes");
  await expect(card.getByText("Ejecutar ahora")).toBeDisabled();
  await prepare(false);
  await expect(card).toContainText("En pausa");
  await card.getByText("Reactivar").click();
  await expect(card).toContainText("Ver informe");
});

import { test, expect, type Page } from "@playwright/test";
async function send(p: Page, q: string) {
  const input = p.locator(".composer > textarea");
  await input.fill(q);
  await input.press("Enter");
  await expect(p.locator(".question").last()).toHaveText(q);
}
test("continúa desde una cita hasta un informe y una programación", async ({
  page: p,
}) => {
  await p.goto("/");
  const scope = p.locator(".composer select");
  await expect(scope).toHaveCount(1);
  await expect(scope).toHaveAccessibleName("Alcance de la consulta");
  await expect(scope).toHaveValue("");
  await send(p, "¿Cómo se renueva el contrato de suministro?");
  await expect(p.locator(".messages")).toContainText("30 días");
  await p.reload();
  await send(p, "Ahora conviértelo en un informe");
  await expect(p.getByLabel("Abrir informe")).toBeVisible();
  await send(p, "Prográmalo cada lunes a las 9");
  const card = p.locator(".actionBox").last();
  await expect(card).toContainText("Semanal");
  await expect(card).toContainText("09:00");
  await card.getByText("Pausar", { exact: true }).click();
  await expect(card).toContainText("En pausa");
  await card.getByText("Ejecutar ahora", { exact: true }).click();
  await expect(card).toContainText("Ver informe");
  await card.getByText("Editar", { exact: true }).click();
  await card.locator("select").selectOption("Diaria");
  await card.getByText("Guardar cambios").click();
  await p.reload();
  await expect(p.locator(".actionBox").last()).toContainText("Diaria");
});
test("componentes interactivos y progreso persistente", async ({ page: p }) => {
  await p.goto("/");
  await send(p, "Compara en tabla todos los expedientes");
  await expect(p.locator(".answerTable")).toContainText("30 días");
  await send(p, "Checklist del contrato de suministro");
  const check = p.locator(".response input[type=checkbox]").first();
  await check.check();
  await p.reload();
  await expect(check).toBeChecked();
  await send(p, "Muestra mi agenda general");
  await p.getByLabel("Filtrar resultados").selectOption("Pendientes");
  await p.locator(".response input[aria-label^=Completar]").first().click();
  await expect(p.locator(".response input[aria-label^=Completar]")).toHaveCount(
    4,
  );
});
test("un recordatorio se entrega en Agenda", async ({ page: p }) => {
  await p.goto("/");
  await send(p, "Recuérdame mañana a las 11 llamar al cliente");
  await p.getByText("Ejecutar ahora").click();
  await expect(p.locator(".messages")).toContainText("Ver recordatorio");
  await p.goto("/calendar");
  await expect(p.locator("main")).toContainText("llamar al cliente");
});
test("automatización por llegada de archivos sin bucles", async ({
  page: p,
}) => {
  await p.goto("/");
  await send(p, "Cuando suba un documento genera un informe");
  await expect(p.locator(".messages")).toContainText("Documento nuevo");
  await p.goto("/library");
  await p.locator("input[type=file]").setInputFiles({
    name: "poliza.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("El importe pendiente vence el 20 de febrero."),
  });
  await expect(p.locator(".files")).toContainText("Informe · Cuando suba");
  await p.reload();
  await expect(p.getByText(/Informe · Cuando suba/)).toHaveCount(1);
});
test("el modelo entrega una interfaz validada sin inyectar código", async ({
  page: p,
}) => {
  await p.route("http://127.0.0.1:11434/api/chat", (route) =>
    route.fulfill({
      json: {
        message: {
          role: "assistant",
          content: JSON.stringify({
            answer: "Resumen",
            ui: {
              title: "Actuaciones",
              kind: "checklist",
              rows: [["Recabar firma"], ["Verificar pago"]],
            },
          }),
        },
      },
    }),
  );
  await p.goto("/assistant/exp0");
  await p.getByLabel("Configurar agente").click();
  await p.getByRole("button", { name: "Modelo", exact: true }).click();
  await p.locator("[name=model]").fill("prueba");
  await p.getByText("Guardar modelo").click();
  await send(p, "¿Qué sigue?");
  await expect(p.locator(".response")).toContainText("Actuaciones");
  await p.getByLabel("Recabar firma").check();
  await expect(p.locator("progress")).toHaveAttribute("value", "1");
});
test("cambia el horario sin perder el día y permite pausar en conversación", async ({
  page: p,
}) => {
  await p.goto("/");
  await send(p, "Cada lunes a las 8 revisa mi agenda");
  await send(p, "Cámbialo a las 10");
  const card = p.locator(".actionBox").last();
  await expect(card).toContainText("10:00");
  await expect(card).toContainText("Semanal");
  await send(p, "Pausa la programación");
  await expect(card).toContainText("En pausa");
});
test("recuerda y olvida una preferencia desde el hilo", async ({ page: p }) => {
  await p.goto("/");
  await send(p, "Prefiero respuestas en español");
  await send(p, "¿Qué recuerdas?");
  await expect(p.locator(".response").last()).toContainText(
    "respuestas en español",
  );
  await send(p, "Olvida respuestas en español");
  await send(p, "¿Qué recuerdas?");
  await expect(p.locator(".response").last()).toContainText("Sin notas");
});

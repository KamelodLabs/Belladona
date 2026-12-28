import { upload } from "./library";
import { enableAgent } from "./service";
import { test, expect, type Page } from "@playwright/test";
async function send(p: Page, q: string) {
  const input = p.locator(".agComposer textarea");
  await input.fill(q);
  await input.press("Enter");
  await expect(p.locator(".agUser").last()).toHaveText(q);
  // The answer is written out over time; it is saved once the turn ends.
  await expect(p.locator('.agTurn[data-phase="running"]')).toHaveCount(0);
}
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
  await expect(p.locator(".agThread")).toContainText("Ver recordatorio");
  await p.goto("/calendar");
  await expect(p.locator("main")).toContainText("llamar al cliente");
});
test("automatización por llegada de archivos sin bucles", async ({
  page: p,
}) => {
  await p.goto("/");
  await send(p, "Cuando suba un documento genera un informe");
  await expect(p.locator(".agThread")).toContainText("Documento nuevo");
  await p.goto("/library");
  await upload(p, {
    name: "poliza.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("El importe pendiente vence el 20 de febrero."),
  });
  await expect(p.locator(".dc-list")).toContainText("Informe · Cuando suba");
  await p.reload();
  await expect(p.getByText(/Informe · Cuando suba/)).toHaveCount(1);
});
test("el modelo entrega una interfaz validada sin inyectar código", async ({
  page: p,
}) => {
  await enableAgent(p);
  await p.route("**/api/agent/chat", (route) =>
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

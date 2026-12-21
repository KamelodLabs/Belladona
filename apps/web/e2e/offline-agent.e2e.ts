import { enableAgent } from "./service";
import { test, expect, type Page } from "@playwright/test";
const endpoint = "**/api/agent/chat";
const input = (page: Page) => page.getByLabel("Consulta", { exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first();
test.beforeEach(async ({ page, baseURL }) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === new URL(baseURL!).origin
      ? route.continue()
      : route.abort(),
  );
  await enableAgent(page);
  await page.goto("/assistant/exp0");
  await expect(input(page)).toBeVisible();
});

test("sin red, un fallo de agente conserva la consulta y permite volver a consultar las fuentes", async ({
  page,
}) => {
  let calls = 0;
  await page.route(endpoint, (route) => {
    calls++;
    return route.abort("internetdisconnected");
  });

  const question = "¿Cómo funciona la renovación?";
  await input(page).fill(question);
  await page.reload();
  await expect(input(page)).toHaveValue(question);
  await page.context().setOffline(true);
  await button(page, "Enviar").click();
  await expect(page.locator(".chatwrap").getByRole("alert")).toContainText(
    "agente",
  );
  await expect(input(page)).toHaveValue(question);
  await page.context().setOffline(false);
  await page.unroute("**/api/agent/status");
  await page.reload();
  await button(page, "Enviar").click();
  await expect(page.locator(".messages")).toContainText("30 días");
  await page.locator(".messages .source").first().click();
  await expect(page.locator("mark").first()).toContainText(/renovación/i);
  expect(calls).toBe(1);
});

test("respuestas inválidas no filtran detalles y un reintento recupera la consulta", async ({
  page,
}) => {
  let attempts = 0;
  await page.route(endpoint, async (route) => {
    expect(route.request().postDataJSON()).not.toHaveProperty("model");
    attempts++;
    if (attempts === 1)
      return route.fulfill({ status: 404, body: "dato interno" });
    if (attempts === 2)
      return route.fulfill({ status: 200, body: "dato interno" });
    return route.fulfill({
      json: { message: { role: "assistant", content: "Respuesta válida" } },
    });
  });
  const question = "Determina el aviso requerido";
  await input(page).fill(question);
  for (let i = 0; i < 2; i++) {
    await button(page, "Enviar").click();
    await expect(page.locator(".chatwrap").getByRole("alert")).toContainText(
      "agente",
    );
    await expect(
      page.locator(".chatwrap").getByRole("alert"),
    ).not.toContainText("dato interno");
    await expect(input(page)).toHaveValue(question);
  }

  await button(page, "Enviar").click();
  await expect(page.locator(".messages")).toContainText("Respuesta válida");
  expect(attempts).toBe(3);
  const draft = "Otra consulta todavía sin enviar";
  await input(page).fill(draft);
  // Regenerating replaces the answer in place and leaves the draft alone.
  await button(page, "Regenerar respuesta").click();
  await expect(
    page.getByRole("button", { name: "Regenerar respuesta", exact: true }),
  ).toHaveCount(1);
  await expect(page.locator(".question")).toHaveCount(1);
  await expect(input(page)).toHaveValue(draft);
  await page.reload();
  await expect(input(page)).toHaveValue(draft);
});

test("detener libera la selección y una respuesta tardía no borra el reintento", async ({
  page,
}) => {
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  await page.route(endpoint, async (route) => {
    const first = ++calls === 1;
    if (first) await delayed;
    await route.fulfill({
      json: {
        message: {
          role: "assistant",
          content: first ? "Respuesta tardía" : "Resultado correcto",
        },
      },
    });
  });

  const question = "Determina el aviso requerido";
  await input(page).fill(question);
  await button(page, "Enviar").click();
  await expect.poll(() => calls).toBe(1);
  try {
    await expect(button(page, "Adjuntar documentos")).toBeDisabled();
    await button(page, "Detener").click();
    await expect(input(page)).toHaveValue(question);
    await expect(button(page, "Adjuntar documentos")).toBeEnabled();
    await button(page, "Enviar").click();
    await expect(page.locator(".messages")).toContainText("Resultado correcto");
  } finally {
    release();
  }
  await page.reload();
  await expect(page.locator(".messages .question")).toHaveCount(1);
  await expect(page.locator(".messages")).not.toContainText("Respuesta tardía");
});

test("si otra pestaña cambia la fuente, la respuesta queda descartada y la consulta disponible", async ({
  page,
}) => {
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  let sent = false;
  await page.route(endpoint, async (route) => {
    sent = true;
    await delayed;
    await route.fulfill({
      json: {
        message: { role: "assistant", content: "Resultado desactualizado" },
      },
    });
  });

  const question = "Determina el aviso requerido";
  await input(page).fill(question);
  await button(page, "Enviar").click();
  await expect.poll(() => sent).toBe(true);
  try {
    const other = await page.context().newPage();
    await other.goto("/studio/doc0");
    const ed = other.locator(".sheet .tiptap");
    await ed.press("Control+End");
    await other.keyboard.insertText(" Cambio externo.");
    await expect(ed).toContainText("Cambio externo.");
  } finally {
    release();
  }
  await expect(page.locator(".chatwrap").getByRole("alert")).toContainText(
    "fuentes cambiaron",
  );
  await expect(input(page)).toHaveValue(question);
  await expect(page.getByText("Resultado desactualizado")).toHaveCount(0);
});

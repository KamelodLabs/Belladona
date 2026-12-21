import { test, expect, type Page } from "@playwright/test";
const endpoint = "http://127.0.0.1:11434/api/chat";
const input = (page: Page) => page.getByLabel("Consulta", { exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first();
async function model(page: Page, value: string) {
  await button(page, "Configurar agente").click();
  await button(page, "Modelo").click();
  await page.locator("[name=model]").fill(value);
  await button(page, "Guardar modelo").click();
}
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === "http://127.0.0.1:3840"
      ? route.continue()
      : route.abort(),
  );
  await page.goto("/assistant/exp0");
  await expect(input(page)).toBeVisible();
});

test("sin red, un fallo de Ollama conserva la consulta y permite volver a extracción local", async ({
  page,
}) => {
  let calls = 0;
  await page.route(endpoint, (route) => {
    calls++;
    return route.abort("internetdisconnected");
  });
  await model(page, "sin-servidor");
  const question = "¿Cómo funciona la renovación?";
  await input(page).fill(question);
  await page.reload();
  await expect(input(page)).toHaveValue(question);
  await page.context().setOffline(true);
  await button(page, "Enviar").click();
  await expect(page.locator(".chatwrap").getByRole("alert")).toContainText(
    "Ollama",
  );
  await expect(input(page)).toHaveValue(question);
  await model(page, "");
  await button(page, "Enviar").click();
  await expect(page.locator(".messages")).toContainText("30 días");
  await page.locator(".messages .source").first().click();
  await expect(page.locator("mark").first()).toContainText(/renovación/i);
  expect(calls).toBe(1);
});

test("respuestas inválidas no filtran detalles y un cambio de modelo recupera la consulta", async ({
  page,
}) => {
  const models: string[] = [];
  await page.route(endpoint, async (route) => {
    const { model } = route.request().postDataJSON();
    models.push(model);
    if (model === "ausente")
      return route.fulfill({ status: 404, body: "dato interno" });
    if (model === "corrupto")
      return route.fulfill({ status: 200, body: "dato interno" });
    return route.fulfill({
      json: { message: { role: "assistant", content: "Respuesta válida" } },
    });
  });
  const question = "Determina el aviso requerido";
  await input(page).fill(question);
  for (const name of ["ausente", "corrupto"]) {
    await model(page, name);
    await button(page, "Enviar").click();
    await expect(page.locator(".chatwrap").getByRole("alert")).toContainText(
      "Ollama",
    );
    await expect(
      page.locator(".chatwrap").getByRole("alert"),
    ).not.toContainText("dato interno");
    await expect(input(page)).toHaveValue(question);
  }
  await model(page, "disponible");
  await button(page, "Enviar").click();
  await expect(page.locator(".messages")).toContainText("Respuesta válida");
  expect(models).toEqual(["ausente", "corrupto", "disponible"]);
  const draft = "Otra consulta todavía sin enviar";
  await input(page).fill(draft);
  await button(page, "Reintentar").click();
  await expect(
    page.getByRole("button", { name: "Reintentar", exact: true }),
  ).toHaveCount(2);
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
  await model(page, "demostración");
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
  await model(page, "prueba-local");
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

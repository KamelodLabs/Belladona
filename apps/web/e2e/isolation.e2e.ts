import { expect, test } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";
import { openPanel } from "./studio";

test("revocar durante una carga no reactiva el enlace", async ({ page }) => {
  await page.goto("/cases/exp0/summary?share=new");
  await page.getByRole("button", { name: "Crear enlace" }).click();
  await page.locator('[name="upload"]').check();
  await page.locator('[name="request"]').fill("Constancia");
  await page.getByRole("button", { name: "Publicar enlace local" }).click();
  const portal = await page.context().newPage();
  await portal.goto(
    await page.getByLabel("Enlace", { exact: true }).first().inputValue(),
  );
  await portal.evaluate(() => {
    File.prototype.text = () =>
      new Promise((resolve) => {
        window.addEventListener("finishRead", () => resolve("Constancia"), {
          once: true,
        });
      });
  });
  await portal.locator("input[type=file]").setInputFiles({
    name: "constancia.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Constancia"),
  });
  await portal.getByText("Enviar al despacho").click();
  await expect(portal.getByText("Enviando…")).toBeVisible();
  await page
    .getByRole("button", { name: "Cerrar", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Revocar" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(portal.locator("h1")).toContainText("revocado");
  await portal.evaluate(() => window.dispatchEvent(new Event("finishRead")));
  await portal.reload();
  await expect(portal.locator("h1")).toContainText("revocado");
  await expect(page.getByText(/constancia\.txt/)).toHaveCount(0);
});

test("cancelar restauración mantiene el borrador del editor", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await openPanel(page, "Versiones");
  await page.getByRole("button", { name: "Leer v1" }).click();
  await page
    .getByRole("button", { name: "Restaurar", exact: true })
    .first()
    .click();
  await page.getByRole("dialog").getByText("Cancelar").click();
  await expect(page.locator("dialog .readerPaper")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".tiptap")).toContainText("30 días");
});

test("cambiar de expediente abre otro hilo sin trasladar el historial", async ({
  page,
}) => {
  await page.goto("/assistant/exp0");
  const prompt = page.getByLabel("Consulta", { exact: true });
  const first = "Recuerda que la referencia es Amanecer";
  await prompt.fill(first);
  await prompt.press("Enter");
  await expect(page.locator(".agUser")).toHaveText(first);
  await expect(page.locator('.agTurn[data-phase="running"]')).toHaveCount(0);
  const path = page.url();
  const second = "¿Qué vence en la sucesión intestamentaria?";
  await prompt.fill(second);
  await prompt.press("Enter");
  await expect(page.locator(".agUser").last()).toHaveText(second);
  await expect(page.locator('.agTurn[data-phase="running"]')).toHaveCount(0);
  await expect(page).not.toHaveURL(path);
  await expect(page.locator(".agThread")).not.toContainText("Amanecer");
  await page.goto(path);
  await expect(page.locator(".agUser")).toHaveText(first);
});

test("las fuentes del editor no salen de su expediente", async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("open:exp0", JSON.stringify(["doc1", "doc0"])),
  );
  await page.goto("/studio/doc0");
  const sources = await openPanel(page, "Fuentes del expediente");
  await expect(sources).toContainText("Anexo de condiciones.docx");
  await expect(sources.locator(".sourceRow")).toHaveCount(1);
});

test("cliente y expediente se persisten juntos o se recuperan juntos", async ({
  page,
}) => {
  await page.goto("/cases");
  await page.getByRole("button", { name: "Nuevo expediente" }).click();
  await page.getByLabel("Nombre del expediente").fill("Recurso con cliente");
  await page.getByRole("button", { name: "Crear cliente nuevo" }).click();
  await page.getByLabel("Nombre del cliente").fill("Contacto de prueba");
  await page.getByLabel("Contraparte").fill("Parte Contraria");
  await page.evaluate((key) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, value) {
      if (k === key && value.includes("Recurso con cliente")) {
        Storage.prototype.setItem = set;
        throw new DOMException("Sin espacio", "QuotaExceededError");
      }
      set.call(this, k, value);
    };
  }, dataKey);
  await page.getByRole("button", { name: "Crear expediente" }).click();
  const retry = page.getByText("Reintentar guardado");
  await expect(retry).toBeVisible();
  const records = () =>
    page.evaluate((key) => {
      const db: DB = JSON.parse(localStorage.getItem(key)!);
      return db.items.filter(
        (i) =>
          i.name === "Contacto de prueba" || i.name === "Recurso con cliente",
      ).length;
    }, dataKey);
  expect(await records()).toBe(0);
  await retry.click();
  expect(await records()).toBe(2);
});

test("un documento sin expediente no redirige el agente ni consulta expedientes ajenos", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".sheet .tiptap").waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    db.items.unshift({
      id: "unassigned",
      kind: "doc",
      name: "Sin asignar",
      text: "Contenido local",
      at: Date.now(),
    });
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.goto("/studio/unassigned");
  const agent = page.getByRole("region", { name: "Agente del documento" });
  const prompt = agent.getByLabel("Consulta", { exact: true });
  await prompt.focus();
  await agent.getByRole("button", { name: "Sin asignar" }).click();
  const query = "¿Qué dice EXP-2026/0418 sobre la renovación?";
  await prompt.fill(query);
  await prompt.press("Enter");
  await expect(agent.getByRole("alert")).toContainText("otro expediente");
  await expect(prompt).toHaveValue(query);
  const saved = () =>
    page.evaluate(
      (key) =>
        (JSON.parse(localStorage.getItem(key)!) as DB).items.filter(
          (d) => d.kind === "chat" && d.parent === "unassigned",
        ),
      dataKey,
    );
  expect(await saved()).toHaveLength(0);
  await prompt.fill("¿Cómo funciona la renovación?");
  await prompt.press("Enter");
  await expect(agent.locator(".question")).toHaveText(
    "¿Cómo funciona la renovación?",
  );
  await expect(agent.locator(".messages")).not.toContainText("30 días");
  await prompt.fill("¿Qué tareas pendientes hay?");
  await prompt.press("Enter");
  await expect(agent.locator(".question")).toHaveCount(2);
  await expect(agent.locator(".messages")).toContainText("Sin tareas");
  await agent.getByLabel("Adjuntar documentos").click();
  await expect(page.getByRole("dialog")).not.toContainText(
    "Contrato de suministro",
  );
  await page.keyboard.press("Escape");
  const chats = await saved();
  expect(chats).toHaveLength(1);
  expect(chats[0].matter).toBe("");
  expect(chats[0].messages?.every((m) => m.scope === "" && !m.source)).toBe(
    true,
  );
  await page.reload();
  await prompt.focus();
  await expect(agent.locator(".question")).toHaveCount(2);
});

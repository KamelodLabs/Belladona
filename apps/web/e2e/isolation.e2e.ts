import { expect, test } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

test("revocar durante una carga no reactiva el enlace", async ({ page }) => {
  await page.goto("/cases/exp0/shared");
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
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  await page.getByLabel("Historial de versiones").click();
  await page
    .getByRole("button", { name: "Restaurar", exact: true })
    .first()
    .click();
  await page.getByRole("dialog").getByText("Cancelar").click();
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
  await expect(page.locator(".question")).toHaveText(first);
  const path = page.url();
  const second = "¿Qué vence en la sucesión intestamentaria?";
  await prompt.fill(second);
  await prompt.press("Enter");
  await expect(page.locator(".question").last()).toHaveText(second);
  await expect(page).not.toHaveURL(path);
  await expect(page.locator(".messages")).not.toContainText("Amanecer");
  await page.goto(path);
  await expect(page.locator(".question")).toHaveText(first);
});

test("una pestaña de otro expediente no se recupera en el editor", async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("open:exp0", JSON.stringify(["doc1", "doc0"])),
  );
  await page.goto("/studio/doc0");
  await expect(page.locator(".editing .tabs a")).toHaveCount(1);
  await expect(page.locator(".editing .tabs a")).toHaveAttribute(
    "href",
    "/studio/doc0",
  );
});

test("cliente y expediente se persisten juntos o se recuperan juntos", async ({
  page,
}) => {
  await page.goto("/cases");
  await page.getByRole("button", { name: "Nuevo expediente" }).click();
  await page.getByLabel("Asunto").fill("Recurso con cliente");
  await page.locator("select[name=client]").selectOption("new");
  await page.getByLabel("Nombre del cliente").fill("Contacto de prueba");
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
  await page.getByRole("button", { name: "Crear", exact: true }).last().click();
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

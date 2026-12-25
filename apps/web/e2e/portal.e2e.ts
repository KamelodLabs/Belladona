import { expect, test, type Page } from "@playwright/test";
import { canon, prefs, requestDraft } from "../src/features/matters/fixtures";
import { dataKey, row } from "../src/features/overview/model";

const link = "/p/7Kd2-QmX9";

/** The sample firm; the power of attorney has already been returned. */
async function seed(page: Page, returned = true) {
  // Only a member of the firm may send; the design's sample lists none.
  const owner = row("member", prefs.name!, {
    id: "ms",
    tag: "Propietario",
    email: prefs.email,
  });
  // Times of the past: the fixture is dated after the clock of the test.
  const items = [owner, ...canon()].map((i) =>
    !returned
      ? i
      : i.id === "r-poder"
        ? { ...i, status: "Corregir", at: 2000 }
        : i.id === "s-ocupacion"
          ? { ...i, submitted: { at: 1000, done: 5, total: 8 } }
          : i,
  );
  await page.goto("/cases");
  await page.evaluate(
    ([key, db]) => localStorage.setItem(key!, db!),
    [dataKey, JSON.stringify({ items, prefs: { ...prefs, requestDraft } })],
  );
}

async function enter(page: Page) {
  await page.goto(link);
  await page.getByLabel("Código de 6 dígitos").fill("482913");
  await expect(page.locator("h1")).toHaveText(
    "Addendum al arrendamiento de Plaza Reforma",
  );
}

test("enviar pide confirmar a quién y el seguimiento no escribe el token", async ({
  page,
}) => {
  await seed(page);
  await page.goto("/cases/plaza/requests/new");
  await page.getByRole("button", { name: "Aceptar las 2" }).click();
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  const confirm = page.getByRole("dialog");
  await expect(confirm).toContainText("rmendoza@grupoaltavista.mx");
  await expect(confirm).toContainText("5 preguntas, 3 archivos por subir");
  await confirm.getByRole("button", { name: "Confirmar envío" }).click();
  await expect(page).toHaveURL(/\/cases\/plaza\/requests\/(?!new)/);
  await expect(page.locator(".rq-link")).toContainText("/p/••••••••");
  const token = await page.evaluate(
    (key) =>
      JSON.parse(localStorage.getItem(key)!).items.find(
        (i: { token?: string; id: string }) =>
          i.token && i.id !== "s-ocupacion",
      ).token as string,
    dataKey,
  );
  expect(token).toMatch(/^[0-9a-f]{32}$/);
  await expect(page.locator("body")).not.toContainText(token);
});

test("cinco códigos erróneos bloquean el enlace, también al recargar", async ({
  page,
}) => {
  await seed(page);
  await page.goto(link);
  const code = page.getByLabel("Código de 6 dígitos");
  for (let i = 0; i < 4; i++) await code.fill("00000" + i);
  await expect(page.locator(".pt-wrong")).toContainText("Te queda 1 intento");
  await code.fill("000009");
  await expect(page.locator(".pt-locked")).toBeVisible();
  await page.reload();
  await expect(code).toBeDisabled();
  await expect(page.locator("main")).not.toContainText("Plaza Reforma");
});

test("el cliente responde, sube, envía una parte y pierde el acceso al revocar", async ({
  page,
}) => {
  await seed(page);
  await enter(page);
  await expect(page.locator(".pt-section b")).toHaveText("5 de 8");
  await expect(page.locator("main")).not.toContainText(
    "señalado por el agente",
  );
  const acta = page.getByLabel("Acta constitutiva y sus reformas");
  await acta.setInputFiles({
    name: "acta.html",
    mimeType: "text/html",
    buffer: Buffer.from("<script>alert(1)</script>"),
  });
  await expect(page.locator(".pt-unsaved")).toContainText("no se admite");
  await acta.setInputFiles({
    name: "acta.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await expect(page.locator(".pt-file")).toContainText(["acta.pdf"]);
  await page.getByLabel(/obras o adaptaciones/).fill("<b>Aire</b> en 2022");
  await expect(page.locator(".pt-section b")).toHaveText("7 de 8");
  // Uploaded and not sent: still the client's, so the firm does not see it.
  const before = await page.context().newPage();
  await before.goto("/cases/plaza/requests/s-ocupacion");
  await expect(before.locator(".rq-answers").first()).toBeVisible();
  await expect(before.locator("main")).not.toContainText("acta.pdf");
  await before.close();
  await page
    .getByRole("button", { name: "Enviar lo que tengo · 7 de 8" })
    .click();
  await expect(page.locator("h1")).toHaveText("Recibimos lo que enviaste");
  const receipt = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar acuse" }).click();
  expect((await receipt).suggestedFilename()).toBe("acuse.txt");

  const firm = await page.context().newPage();
  await firm.goto("/cases/plaza/requests/s-ocupacion");
  await expect(firm.locator(".rq-answers")).toContainText([
    "<b>Aire</b> en 2022",
  ]);
  await expect(firm.locator("main")).toContainText("acta.pdf");
  await firm.getByRole("button", { name: "Revocar" }).click();
  await firm
    .getByRole("dialog")
    .getByRole("button", { name: "Revocar" })
    .click();
  await expect(page.locator("h1")).toHaveText("Este enlace ya no está activo");
});

test("lo escrito sobrevive a un guardado que falla", async ({ page }) => {
  await seed(page);
  await enter(page);
  await page.evaluate((key) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, value) {
      if (k === key)
        throw new DOMException("Sin espacio", "QuotaExceededError");
      set.call(this, k, value);
    };
  }, dataKey);
  const works = page.getByLabel(/obras o adaptaciones/);
  await works.fill("Se cambió el piso");
  await expect(page.locator(".pt-unsaved")).toContainText("Sin guardar");
  await page.reload();
  await page.getByLabel("Código de 6 dígitos").fill("482913");
  await expect(works).toHaveValue("Se cambió el piso");
  await expect(page.locator("li", { has: works })).toContainText("Guardado");
});

test("lo escrito en una solicitud sin enviar sigue ahí al volver", async ({
  page,
}) => {
  await seed(page);
  await page.goto("/cases/plaza/requests/new");
  await page
    .getByLabel("Pregunta", { exact: true })
    .first()
    .fill("¿Quién firma?");
  await page.goto("/cases/plaza");
  await page.goto("/cases/plaza/requests/new");
  await expect(
    page.getByLabel("Pregunta", { exact: true }).first(),
  ).toHaveValue("¿Quién firma?");
});

test("el despacho acepta una entrega marcada y queda auditado", async ({
  page,
}) => {
  await page.context().clearCookies();
  await page.goto("/cases/plaza/requests/s-ocupacion");
  await page.getByRole("button", { name: "Aceptar así" }).click();
  await expect(page.locator(".toast")).toContainText("Entrega aceptada");
  await page.reload();
  await expect(page.getByRole("button", { name: "Aceptar así" })).toHaveCount(
    0,
  );
});

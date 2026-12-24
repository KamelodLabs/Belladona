import { expect, test } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";
import { goToClause } from "./studio";

test("un archivo dañado o una cuota agotada dejan la solicitud abierta y el envío es recuperable", async ({
  page,
}) => {
  await page.goto("/cases/exp0/summary?share=new");
  await page.getByRole("button", { name: "Crear enlace" }).click();
  await page.locator('[name="upload"]').check();
  await page.locator('[name="request"]').fill("Contrato y anexo");
  await page.locator('select[name="form"]').selectOption({ index: 1 });
  await page.getByRole("button", { name: "Publicar enlace local" }).click();
  const portal = await page.context().newPage();
  await portal.goto(
    await page.getByLabel("Enlace", { exact: true }).first().inputValue(),
  );
  const input = portal.locator("input[type=file]");
  const submit = portal.getByRole("button", { name: "Enviar al despacho" });
  const attachment = (name: string) => ({
    name,
    mimeType: "text/plain",
    buffer: Buffer.from("Documento de prueba"),
  });
  await input.setInputFiles([
    attachment("contrato.txt"),
    attachment("roto.docx"),
  ]);
  const answers = portal.locator("textarea");
  await expect(answers.first()).toBeVisible();
  for (const answer of await answers.all())
    await answer.fill("Respuesta de prueba");
  const count = () =>
    page.evaluate(
      (key) =>
        (JSON.parse(localStorage.getItem(key)!) as DB).items.filter(
          (i) => i.kind === "delivery",
        ).length,
      dataKey,
    );
  const before = await count();
  await submit.click();
  await expect(portal.getByRole("status")).toContainText("roto.docx");
  await expect(submit).toBeEnabled();
  expect(await count()).toBe(before);
  await portal.getByRole("button", { name: "Quitar roto.docx" }).click();
  await input.setInputFiles(attachment("anexo.txt"));
  await portal.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) {
        Storage.prototype.setItem = write;
        throw new DOMException("Cuota", "QuotaExceededError");
      }
      write.call(this, k, v);
    };
  }, dataKey);
  await submit.click();
  await expect(portal.getByRole("status")).toContainText("No se envió");
  await expect(answers.first()).toHaveValue("Respuesta de prueba");
  expect(await count()).toBe(before);
  await submit.click();
  await expect(
    portal.getByRole("status").filter({ hasText: "Gracias" }),
  ).toBeVisible();
  expect(await count()).toBe(before + 3);
  await portal.reload();
  await expect(submit).toHaveCount(0);
  await expect(portal.getByText(/anexo.txt/)).toHaveCount(1);
});

test("detener una revisión conserva lo ya respondido", async ({ page }) => {
  await page.goto("/library");
  await page.locator(".dc-list").waitFor();
  const ids = await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!);
    const ids = Array.from({ length: 30 }, (_, i) => "stop" + i);
    for (const id of ids)
      db.items.push({
        id,
        kind: "doc",
        name: id + ".pdf",
        text: "Vigencia de doce meses.",
        at: Date.now(),
        matter: "exp0",
      });
    localStorage.setItem(key, JSON.stringify(db));
    return ids;
  }, dataKey);
  await page.goto("/reviews/new?matter=exp0&docs=" + ids.join(","));
  await page.getByLabel("Nombre de la revisión").fill("Control");
  await page.getByRole("button", { name: "Crear revisión" }).click();
  await page.locator("td[data-run=answered]").first().waitFor();
  await page.getByRole("button", { name: "Detener" }).click();
  await expect(page.getByRole("button", { name: "Detener" })).toHaveCount(0);
  await expect(page.locator("td[data-run=answered]").first()).toBeVisible();
  await expect(page.locator("td[data-run=not_run]").first()).toBeVisible();
  await page.reload();
  await expect(page.locator("td[data-run=not_run]").first()).toBeVisible();
});

test("el despacho vacío crea un asunto con documento y tarea y retoma al volver", async ({
  page,
}) => {
  await page.goto("/onboarding");
  await page.getByText("Configurar después").click();
  await expect(page).toHaveURL("/");
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    db.items = db.items.filter((d) => d.kind === "member");
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await page.locator("nav a[href='/cases']").first().click();
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await press("Crear el primer expediente");
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Nombre del expediente")
    .fill("Convenio de suministro");
  await dialog.getByRole("button", { name: "Crear cliente nuevo" }).click();
  await dialog.getByLabel("Nombre del cliente").fill("Acero de prueba");
  await dialog.getByLabel("Contraparte").fill("Parte Contraria");
  await press("Crear expediente");
  await expect(page.locator("h1")).toHaveText("Convenio de suministro");
  const matter = page.url();
  await page.getByRole("link", { name: "Documentos" }).last().click();
  await press("Nuevo");
  await page.getByRole("menuitem", { name: "Redactar documento" }).click();
  await dialog.locator("input[name=name]").fill("Condiciones iniciales");
  await press("Crear");
  const editor = page.locator(".sheet .tiptap");
  await editor.press("Control+End");
  await page.keyboard.type(" Plazo de prueba");
  await page.locator(".ed-crumb a").click();
  await expect(page).toHaveURL(matter);
  await page.locator("main a[href$='/agenda']").click();
  await press("Nuevo plazo o tarea");
  await dialog.locator("input[name=name]").fill("Revisar el plazo");
  await press("Crear");
  await expect(page.locator("main")).toContainText("Revisar el plazo");
  await page.locator(".appAccount").click();
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await page.getByText("Explorar la demostración").click();
  await page.goto(matter);
  await expect(page.locator("h1")).toHaveText("Convenio de suministro");
  const items = await page.evaluate(
    (key) => (JSON.parse(localStorage.getItem(key)!) as DB).items,
    dataKey,
  );
  const id = items.find((i) => i.kind === "case")!.id;
  expect(items.filter((i) => i.kind === "client")).toHaveLength(1);
  expect(
    items.filter((i) => i.kind === "task" && i.matter === id),
  ).toHaveLength(1);
  expect(
    items.find((i) => i.kind === "doc" && i.matter === id)?.text,
  ).toContain("Plazo de prueba");
});

test("un enlace de tipo incorrecto no abre el contenido de otro módulo", async ({
  page,
}) => {
  for (const path of [
    "templates/doc0",
    "assistant/doc0",
    "reviews/exp0",
    "library/exp0",
  ]) {
    await page.goto("/" + path);
    await expect(page.locator("main h1")).toHaveText("No encontrado");
    await expect(page.locator("main")).not.toContainText(
      "La renovación será automática",
    );
  }
  await page.goto("/reviews/inexistente");
  await expect(page.locator("main h1")).toHaveText("No encontrado");
});

test("el índice reconoce cláusulas de texto y los campos guardan una identidad al renombrar", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const editor = page.locator(".sheet .tiptap");
  await expect(editor).toBeVisible();
  await goToClause(page, /Renovación/);
  expect(
    await editor.evaluate(
      (e) =>
        e.contains(getSelection()?.anchorNode || null) &&
        getSelection()?.anchorNode?.textContent,
    ),
  ).toContain("TERCERA");
  await editor.press("Control+End");
  await page.keyboard.type(" @Aceptado");
  await editor.press("Enter");
  await page.getByLabel("Tipo de campo").selectOption("boolean");
  await page.getByLabel("Valor del campo").selectOption("false");
  await page.getByRole("form").getByText("Insertar", { exact: true }).click();
  await editor.press("Control+End");
  await page.keyboard.type(" @Aceptado");
  await editor.press("Enter");
  const chips = editor.locator("[data-field]");
  await expect(chips).toHaveText(["No", "No"]);
  await chips.first().click();
  await page.getByLabel("Nombre del campo").fill("Autorización");
  await page.getByLabel("Valor del campo").selectOption("true");
  await press("Aplicar a todo el documento");
  await page.reload();
  await expect(chips).toHaveText(["Sí", "Sí"]);
  await chips.last().click();
  await expect(page.getByLabel("Nombre del campo")).toHaveValue("Autorización");
});

test("agenda conserva hora entre años y excluye del lote una tarea completada por otra pestaña", async ({
  page,
}) => {
  await page.goto("/calendar");
  const first = page.locator(".task").first();
  const name = (await first.locator("b").innerText()).trim();
  const getTask = () =>
    page.evaluate(
      ({ key, name }) =>
        (JSON.parse(localStorage.getItem(key)!) as DB).items.find(
          (d) => d.kind === "task" && d.name === name,
        )!,
      { key: dataKey, name },
    );
  const initial = await getTask();
  await first.locator("summary").click();
  await first.getByLabel("Nueva fecha").fill("2027-01-02");
  await first.getByText("Aplicar fecha").click();
  expect((await getTask()).date).toBe("2027-01-02" + initial.date!.slice(10));
  await page.getByRole("button", { name: "Deshacer" }).click();
  expect((await getTask()).date).toBe(initial.date);
  await page.getByRole("button", { name: "Seleccionar tareas" }).click();
  const checks = page.locator(".task input[type=checkbox]");
  await checks.first().check();
  await checks.nth(1).check();
  const other = await page.context().newPage();
  await other.goto("/calendar");
  await other
    .getByLabel("Estado de " + name, { exact: true })
    .selectOption("Hecha");
  await page
    .getByRole("button", { name: "Completar seleccionadas (1)" })
    .click();
  await page.getByRole("button", { name: "Deshacer" }).click();
  expect((await getTask()).status).toBe("Hecha");
  await expect(page.locator(".task select").nth(1)).toHaveValue("Pendiente");
});

test("si el espacio de trabajo no carga se muestra un error propio con reintento", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) {
      if (k === key && !sessionStorage.getItem("healed"))
        throw new DOMException("Sin acceso", "SecurityError");
      return get.call(this, k);
    };
  }, dataKey);
  await page.goto("/cases");
  const alert = page.getByRole("alert");
  await expect(
    alert.getByText("No se pudo cargar el espacio de trabajo"),
  ).toBeVisible();
  await expect(page.getByText("Reintentar guardado")).toHaveCount(0);
  await page.evaluate(() => sessionStorage.setItem("healed", "1"));
  await alert.getByRole("button", { name: "Reintentar" }).click();
  await expect(
    page.getByRole("heading", { name: "Expedientes" }),
  ).toBeVisible();
  await expect(
    page.getByText("No se pudo cargar el espacio de trabajo"),
  ).toHaveCount(0);
});

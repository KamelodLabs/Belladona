import { test, expect, type Page } from "@playwright/test";
const press = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
test(
  "expediente conserva búsqueda, edición de etapa y Escape",
  { tag: "@desktop" },
  async ({ page: p }) => {
    await p.goto("/cases");
    const q = p.getByPlaceholder("Buscar expediente");
    await q.fill("amparo");
    const stage = p.locator("tbody select");
    await stage.selectOption("Sentencia");
    await expect(stage).toHaveValue("Sentencia");
    await p.locator("tbody a.start").click();
    await p.locator(".crumb a").click();
    await expect(q).toHaveValue("amparo");
    await q.press("Escape");
    await expect(p.locator("tbody tr")).toHaveCount(5);
  },
);
test("alta rápida en expediente hereda el contexto", async ({ page: p }) => {
  await p.goto("/cases/exp0/tasks");
  const field = p.locator(".quickTask input").first();
  await field.fill("Preparar acta");
  await field.press("Enter");
  await press(p, "Preparar acta");
  await expect(p.locator("dialog select[name=matter]")).toHaveValue("exp0");
});
test("mover en semana con teclado conserva hora y permite deshacer", async ({
  page: p,
}) => {
  await p.goto("/calendar");
  await press(p, "Semana");
  const lane = p.locator(".week .lane");
  const today = lane.filter({ has: p.locator("button.primary") });
  const index = await today.evaluate((el) =>
    Array.from(el.parentElement!.children).indexOf(el),
  );
  const grip = today.locator(".grip").first();
  const name = await grip.getAttribute("aria-label");
  await grip.press("Space");
  await p.waitForTimeout(180);
  await p.keyboard.press(index === 6 ? "ArrowLeft" : "ArrowRight");
  await p.waitForTimeout(180);
  await p.keyboard.press("Space");
  const target = lane.nth(index === 6 ? 5 : index + 1);
  await expect(target.getByLabel(name!)).toBeVisible();
  await expect(target).toContainText("12:30");
  await press(p, "Deshacer");
  await expect(today.getByLabel(name!)).toBeVisible();
});
test("Biblioteca descarta selección oculta y permite recuperar documentos", async ({
  page: p,
}) => {
  await p.goto("/library");
  const item = p.locator(".file input").first();
  await item.check();
  const q = p.locator("section .find input");
  await q.fill("nada-xyz");
  await expect(p.getByText("1 seleccionados")).toHaveCount(0);
  await q.press("Escape");
  const count = await p.locator(".file").count();
  await item.check();
  await press(p, "Papelera");
  await expect(p.locator(".file")).toHaveCount(count - 1);
  await press(p, "Deshacer");
  await expect(p.locator(".file")).toHaveCount(count);
});
test("plantilla mantiene los hechos al asociar expediente", async ({
  page: p,
}) => {
  await p.goto("/templates");
  await p.locator(".directCard h2 a").first().click();
  const f = p.getByLabel("hechos", { exact: true });
  await f.fill("Texto manual");
  await p.locator("section select").first().selectOption("exp0");
  await expect(f).toHaveValue("Texto manual");
  await expect(p.getByLabel("cliente", { exact: true })).toHaveValue(
    "Constructora del Norte",
  );
});
test("comentario de revisión sobrevive cambio de celda y ampliación de tabla", async ({
  page: p,
}) => {
  await p.goto("/reviews/new");
  await p.locator("input[name=name]").fill("Revisión final");
  await p.locator(".checklist button").first().click();
  await press(p, "Crear revisión");
  await press(p, "Ejecutar");
  const cell = p.locator(".cell").first();
  await expect(cell).toContainText("doce meses");
  await cell.click();
  const comment = p.getByLabel("Comentario", { exact: true });
  await comment.fill("Verificar firma");
  await press(p, "Siguiente pendiente");
  await press(p, "Documentos · 1");
  await p.locator(".checklist button[aria-pressed=false]").first().click();
  await cell.click();
  await expect(comment).toHaveValue("Verificar firma");
  await press(p, "Ejecutar");
  await press(p, "Cancelar");
  await expect(comment).toHaveValue("Verificar firma");
});
test("móvil abre el agente desde la barra y conserva la lista", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/library");
  await p.locator(".mobileAgent").click();
  await expect(p.locator("dialog")).toBeVisible();
  await p.keyboard.press("Escape");
  await expect(p.locator(".file").first()).toBeVisible();
});
test("portal admite soltar, añadir y quitar antes del envío", async ({
  page: p,
}) => {
  await p.goto("/cases/exp0/shared");
  await press(p, "Crear enlace");
  await p.locator('[name="upload"]').check();
  await p.locator('[name="request"]').fill("Constancia");
  await p.locator("dialog .primary").click();
  await p.goto(
    await p.getByLabel("Enlace", { exact: true }).first().inputValue(),
  );
  const dataTransfer = await p.evaluateHandle(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(["abc"], "primero.txt", { type: "text/plain" }));
    return dt;
  });
  await p.locator(".uploadArea").dispatchEvent("drop", { dataTransfer });
  await p.locator("input[type=file]").setInputFiles({
    name: "segundo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("dos"),
  });
  await press(p, "Quitar primero.txt");
  await press(p, "Enviar al despacho");
  await expect(p.locator("body")).toContainText("segundo.txt · Por revisar");
  await expect(p.locator("body")).not.toContainText("primero.txt");
});
test("las pestañas activas quedan a la vista en pantallas estrechas", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 780 });
  for (const url of ["/templates", "/cases/exp0/shared", "/settings/data"]) {
    await p.goto(url);
    const tab = p.locator("section nav a[aria-current=page]");
    await expect(tab).toBeInViewport({ ratio: 0.95 });
  }
});

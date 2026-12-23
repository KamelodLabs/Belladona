import { docRow, upload } from "./library";
import { test, expect, type Page } from "@playwright/test";
import { openPanel, saveWord, startTracking } from "./studio";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});
test("expediente, plazo y consulta con cita", async ({ page: p }) => {
  await p.goto("/cases");
  await click(p, "Nuevo expediente");
  await p.getByLabel("Nombre del expediente").fill("Recurso Norte");
  await p.getByLabel("Cliente", { exact: true }).selectOption("cli0");
  await p.getByLabel("Contraparte").fill("Parte Contraria");
  await click(p, "Crear expediente");
  await expect(p.locator("h1")).toHaveText("Recurso Norte");
  await p.locator("main a[href$='/agenda']").click();
  await click(p, "Nuevo plazo o tarea");
  await p.locator("input[name=name]").fill("Revisar autos");
  await click(p, "Crear");
  await expect(p.getByRole("button", { name: /Revisar autos/ })).toBeVisible();
  await p.goto("/assistant/exp0");
  await p
    .getByLabel("Consulta", { exact: true })
    .fill("¿Cómo funciona la renovación?");
  await click(p, "Enviar");
  await expect(p.locator(".agThread")).toContainText("30 días");
  await p.locator(".agThread .cite").click();
  await expect(p.locator("mark")).toContainText("renovación");
  await p.reload();
  await expect(p.locator(".agThread")).toContainText("30 días");
});
test("enlace limitado, entrega, aceptación y revocación", async ({
  page: p,
}) => {
  await p.goto("/cases/exp0/summary?share=new");
  await click(p, "Crear enlace");
  await p.locator(".checklist button").first().click();
  await p.locator('[name="upload"]').check();
  await p.locator('[name="request"]').fill("Constancia");
  await p.locator("dialog .primary").click();
  const link = await p
    .getByLabel("Enlace", { exact: true })
    .first()
    .inputValue();
  const portal = await p.context().newPage();
  await portal.goto(link);
  await expect(portal.locator("summary")).toHaveCount(1);
  await expect(portal.locator("body")).not.toContainText("Sucesión");
  await portal.locator("input[type=file]").setInputFiles({
    name: "constancia.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Constancia de prueba"),
  });
  await click(portal, "Enviar al despacho");
  await expect(portal.getByText(/Gracias/)).toBeVisible();
  await click(p, "Cerrar");
  await click(p, "Aceptar y archivar");
  await expect(p.locator("main")).toContainText("Aceptado");
  await click(p, "Revocar");
  await click(p, "Confirmar");
  await expect(portal.locator("h1")).toContainText("revocado");
});
test("edición, comentarios, versiones, tabla y descarga DOCX", async ({
  page: p,
}) => {
  await p.goto("/studio/doc0");
  const editor = p.locator(".tiptap");
  await editor.click();
  await p.keyboard.press("Control+End");
  await p.keyboard.type(" Aprobado");
  await openPanel(p, "Versiones");
  await click(p, "Guardar instantánea");
  await click(p, "Cerrar panel");
  await p.reload();
  await expect(editor).toContainText("Aprobado");
  await click(p, "Insertar");
  await click(p, "Tabla");
  await click(p, "3 filas, 3 columnas");
  await expect(editor.locator("td")).toHaveCount(9);
  await openPanel(p, "Comentarios");
  await click(p, "Añadir comentario");
  await p.getByLabel("Nuevo comentario").fill("Verificar nombres");
  await click(p, "Publicar");
  await expect(p.locator(".inspector")).toContainText("Verificar nombres");
  await click(p, "Resolver");
  const file = await saveWord(p);
  const path = await (await file).path();
  await p.goto("/library");
  await upload(p, {
    name: "prueba.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: await (await import("node:fs/promises")).readFile(path),
  });
  await docRow(p, "prueba.docx").locator(".dc-open").click();
  await expect(p.locator(".dc-preview")).toContainText("Aprobado");
  await click(p, "Abrir");
  await expect(editor).toContainText("Aprobado");
});
test("revisión en tabla y corrección", async ({ page: p }) => {
  await p.goto("/reviews/new");
  await p.locator("input[name=name]").fill("Riesgos");
  await p.locator(".checklist button").first().click();
  await click(p, "Crear revisión");
  await click(p, "Ejecutar");
  await expect(p.locator(".cell").first()).toContainText("doce meses");
  await p.locator(".cell").first().click();
  await click(p, "Corregir");
  await p.locator("dialog textarea").fill("Doce meses");
  await click(p, "Guardar");
  await click(p, "Marcar verificada");
  await expect(p.locator(".cell").first()).toContainText("Verificado");
});
test("navegación móvil, tema y filtros", async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/");
  await p.locator(".ui-tabbar a[href='/firm']").click();
  await p.locator(".appAccountMark").click();
  await p.getByRole("menuitem", { name: "Ajustes" }).click();
  await p.locator('main a[href="/firm/settings/style"]').click();
  await p.locator("[name=theme]").selectOption("dark");
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  await p.locator('.ui-tabbar a[href="/cases"]').click();
  await p.locator(".mx-search input").fill("Amparo");
  await expect(p.locator("tbody tr")).toHaveCount(1);
  await p.goBack();
  await expect(p.locator("h1")).toHaveText("Configuración");
});

test("seguimiento, restauración y comparación con decisión individual", async ({
  page: p,
}) => {
  await p.goto("/studio/doc0");
  await startTracking(p);
  const editor = p.locator(".tiptap");
  await editor.click();
  await p.keyboard.press("Control+End");
  await p.keyboard.type(" NUEVO");
  await expect(p.locator(".inspector ins")).toContainText("NUEVO");
  await click(p, "Rechazar todos");
  await expect(editor).not.toContainText("NUEVO");
  await p.goto("/compare/doc0/doc0");
  await expect(p.locator("del").first()).toBeVisible();
  await click(p, "Rechazar");
  await click(p, "Crear copia con cambios aceptados y pendientes");
  await expect(p.locator("header h1")).toContainText("Conciliado");
});
test("plantilla vinculada al expediente, tarea y recarga", async ({
  page: p,
}) => {
  await p.goto("/templates");
  await p.locator(".directCard h2 a").first().click();
  await p.locator("section select").first().selectOption("exp0");
  await p.getByLabel("hechos", { exact: true }).fill("Se recibió el contrato");
  await click(p, "Preparar borrador");
  await expect(p.locator(".tiptap")).toContainText("Constructora del Norte");
  await expect(p.locator(".tiptap")).toContainText("Se recibió el contrato");
  await p.goto("/calendar");
  await click(p, "Kanban");
  const tasks = p.locator(".task select");
  await tasks.first().selectOption("Hecha");
  await p.reload();
  await p.getByLabel("Plazo y estado").selectOption("Hechas");
  await expect(p.locator(".task")).toHaveCount(1);
});
test("PDF local con capa de texto", async ({ page: p }) => {
  await p.goto("/library");
  const printer = await p.context().newPage();
  await printer.setContent("<p>Penalización del 8 %</p>");
  const buffer = await printer.pdf();
  await printer.close();
  await upload(p, {
    name: "prueba.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await expect(p.locator(".dc-tray")).toContainText("Listo", {
    timeout: 12000,
  });
  await p
    .getByRole("checkbox", { name: "Seleccionar prueba.pdf" })
    .check({ force: true });
  await click(p, "Preguntar al agente");
  await p.getByLabel("Consulta", { exact: true }).fill("Penalización");
  await click(p, "Enviar");
  await expect(p.locator(".agThread")).toContainText("8 %");
});
test("configurar cuestionario, completar y convertir en borrador", async ({
  page: p,
}) => {
  await p.goto("/cases/exp0/summary?share=new");
  await click(p, "Crear enlace");
  await p.locator("select[name=form]").selectOption({ index: 1 });
  await p.locator("dialog .primary").click();
  const url = await p
    .getByLabel("Enlace", { exact: true })
    .first()
    .inputValue();
  const portal = await p.context().newPage();
  await portal.goto(url);
  await portal.locator("textarea").first().waitFor();
  for (const field of await portal.locator("textarea").all())
    await field.fill("Datos de prueba");
  await click(portal, "Enviar al despacho");
  await click(p, "Cerrar");
  await click(p, "Preparar borrador");
  await expect(p.locator(".tiptap")).toContainText("Datos de prueba");
});
test("una consulta general devuelve una respuesta con fuente", async ({
  page: p,
}) => {
  await p.goto("/");
  await p
    .getByLabel("Consulta", { exact: true })
    .fill("¿Cómo se renueva el contrato?");
  await click(p, "Enviar");
  await expect(p.locator(".agThread")).toContainText("30 días");
  await expect(p.locator(".cite").first()).toBeVisible();
});
test("consulta contextual, retorno al foco y navegación consolidada", async ({
  page: p,
}) => {
  await p.goto("/cases/exp0");
  await expect(p.locator("aside nav a[href='/firm/templates']")).toHaveCount(0);
  await click(p, "Preguntar al agente");
  // The question opens in Agente with the matter already chosen.
  await expect(p).toHaveURL(/assistant\/exp0$/);
  await p
    .getByLabel("Consulta", { exact: true })
    .fill("¿Cómo se renueva el contrato?");
  await click(p, "Enviar");
  await expect(p.locator(".agThread")).toContainText("30 días");
  await p.locator("aside nav a[href='/firm']").click();
  await expect(p.locator("main a[href='/firm/templates']")).toBeVisible();
  // The tools keep their screen until the unit that replaces them.
  await p.goto("/tools");
  await expect(
    p.getByRole("heading", { name: "Herramientas", level: 1 }),
  ).toBeVisible();
});
test("conserva filtros entre vistas y permite mover con teclado", async ({
  page: p,
}) => {
  await p.goto("/calendar");
  await p.getByLabel("Plazo y estado").selectOption("Próximas");
  await click(p, "Kanban");
  await expect(p.getByLabel("Plazo y estado")).toHaveValue("Próximas");
  await click(p, "Limpiar filtros");
  const grip = p.locator(".lane").first().locator(".grip").first();
  const name = await grip.getAttribute("aria-label");
  await grip.press("Space");
  await p.waitForTimeout(150);
  await p.keyboard.press("ArrowRight");
  await p.waitForTimeout(150);
  await p.keyboard.press("Space");
  await expect(p.locator(".lane").nth(1).getByLabel(name!)).toBeVisible();
  await click(p, "Deshacer");
  await expect(p.locator(".lane").first().getByLabel(name!)).toBeVisible();
});
test("en el teléfono un documento se lee y se vuelve a la lista", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/library");
  await p
    .locator(".dc-phone button")
    .filter({ hasText: "Contrato de suministro" })
    .first()
    .click();
  await expect(p.locator(".dc-reading")).toContainText("Renovación");
  await click(p, "Volver");
  await expect(p).toHaveURL(/library$/);
  await expect(p.locator(".dc-phone")).toBeVisible();
});
test("arrastra una tarea y conserva el destino", async ({ page: p }) => {
  await p.goto("/calendar");
  await click(p, "Kanban");
  const grip = p.locator(".lane").first().locator(".grip").first();
  const name = await grip.getAttribute("aria-label");
  const start = (await grip.boundingBox())!;
  const end = (await p.locator(".lane").last().boundingBox())!;
  await p.mouse.move(start.x + 5, start.y + 5);
  await p.mouse.down();
  await p.mouse.move(start.x + 25, start.y + 5, { steps: 4 });
  await p.mouse.move(end.x + 50, end.y + 80, { steps: 12 });
  await p.mouse.up();
  await p.reload();
  await click(p, "Kanban");
  await expect(p.locator(".lane").last().getByLabel(name!)).toBeVisible();
});
test("un duplicado se guarda como versión y se compara", async ({
  page: p,
}) => {
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("/library");
  const file = (text: string) => ({
    name: "Nota.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  });
  await upload(p, file("Plazo de treinta días."));
  await upload(p, file("Plazo de sesenta días."));
  await p.getByRole("button", { name: "Guardar como versión" }).click();
  await expect(docRow(p, "Nota.txt")).toContainText("v2");
  // The settled tray is closed so it does not cover the panel.
  await click(p, "Cerrar subidas");
  await docRow(p, "Nota.txt").locator(".dc-open").click();
  await click(p, "Comparar versiones");
  await expect(p).toHaveURL(/compare\//);
  await expect(p.locator("main")).toContainText("sesenta");
});
test("crear desde el expediente hereda el asunto", async ({ page: p }) => {
  await p.goto("/cases/exp0/agenda");
  await click(p, "Nuevo plazo o tarea");
  await p.locator("dialog input[name=name]").fill("Revisar anexos");
  await click(p, "Crear");
  await expect(p.locator("main")).toContainText("Revisar anexos");
});

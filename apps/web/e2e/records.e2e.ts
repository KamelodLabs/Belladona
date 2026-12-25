import { test, expect } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

test("un plazo sin urgencia no se colorea", async ({ page }) => {
  await page.goto("/cases");
  const due = page.locator("tbody td.mx-due");
  await expect(due.first()).toBeVisible();
  const colors = await due.evaluateAll((els) =>
    els.map((e) => [
      e.getAttribute("data-tone"),
      getComputedStyle(e.querySelector("b")!).color,
    ]),
  );
  const urgent = colors.find(([tone]) => tone)![1];
  const calm = colors.find(([tone]) => !tone)![1];
  expect(urgent).not.toBe(calm);
});

test("archivar saca el expediente de la lista y de la búsqueda, y se puede restaurar", async ({
  page,
}) => {
  await page.goto("/cases/exp0");
  await page.getByRole("button", { name: "Más acciones" }).click();
  await page.getByRole("menuitem", { name: "Archivar expediente" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Archivar expediente" })
    .click();
  const listed = page.locator('tbody a[href="/cases/exp0"]');
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await expect(listed).toHaveCount(0);
  await page.getByRole("button", { name: /Ver archivados/ }).click();
  await page.getByRole("button", { name: "Restaurar" }).click();
  await page.goto("/cases");
  await expect(listed).toHaveCount(1);
});

test("no se crea un expediente con un conflicto sin resolver", async ({
  page,
}) => {
  await page.goto("/cases/exp0");
  await page.getByRole("button", { name: "Más acciones" }).waitFor();
  await page.goto("/cases?new=1");
  const form = page.getByRole("dialog");
  const create = form.getByRole("button", { name: "Crear expediente" });
  await form.getByLabel("Nombre del expediente").fill("Recurso adverso");
  await form.getByRole("button", { name: "Crear cliente nuevo" }).click();
  await form.getByLabel("Nombre del cliente").fill("Cliente Nuevo");
  await expect(create).toBeDisabled();
  // Acting against somebody who is already a client of the firm.
  const client = await page.evaluate(
    (key) =>
      (JSON.parse(localStorage.getItem(key)!) as DB).items.find(
        (i) => i.id === "cli0",
      )!.name,
    dataKey,
  );
  await form.getByLabel("Contraparte").fill(client);
  await expect(form.getByText("Posible conflicto")).toBeVisible();
  await expect(create).toBeDisabled();
  await form.getByRole("button", { name: "Dispensar con motivo" }).click();
  await form.getByLabel("Motivo de la dispensa").fill("No es adverso");
  await form.getByRole("button", { name: "Registrar dispensa" }).click();
  await create.click();
  await expect(page.locator("h1")).toHaveText("Recurso adverso");
});

test("un cambio de etapa se confirma y queda en la actividad", async ({
  page,
}) => {
  await page.goto("/cases");
  const stage = page.getByRole("button", { name: /^Etapa de Amparo/ });
  await stage.click();
  await page.getByRole("menuitemradio", { name: "Sentencia" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(stage).toContainText("Sentencia");
  await page.locator("tbody a[data-row]", { hasText: "Amparo" }).click();
  await page.getByRole("link", { name: "Actividad", exact: true }).click();
  await expect(page.locator(".mx-activity")).toContainText(
    "cambió la etapa a Sentencia",
  );
});

test("el perfil Lector lee y pregunta, sin editar ni compartir", async ({
  page,
}) => {
  await page.goto("/cases");
  await page.locator("tbody a[data-row]").first().waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    db.prefs.role = "Lector";
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.goto("/cases/exp0");
  await expect(page.getByText("Tienes acceso de Lector")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Preguntar al agente" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Compartir", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Más acciones" })).toHaveCount(
    0,
  );
});

// The Galeeuz design replaced the sliding indicator with an instant underline.
test("la pestaña activa se marca al instante", async ({ page }) => {
  await page.goto("/cases/exp0");
  const activity = page
    .locator(".ui-tabs")
    .getByRole("link", { name: "Actividad" });
  await activity.click();
  await expect(page).toHaveURL(/activity$/);
  await expect(activity).toHaveAttribute("aria-current", "page");
});

test("un espacio sin expedientes invita a crear el primero", async ({
  page,
}) => {
  await page.goto("/onboarding");
  await page.getByText("Omitir y entrar").click();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    db.items = db.items.filter((d) => d.kind === "member");
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await page.goto("/cases");
  await expect(page.getByText("Aún no hay expedientes")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Crear el primer expediente" }),
  ).toBeVisible();
});

test("una búsqueda sin coincidencias no se presenta como primer uso", async ({
  page,
}) => {
  await page.goto("/cases");
  await page.locator(".mx-search input").fill("zzzz");
  await expect(
    page.getByText("Sin expedientes con estos filtros"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Quitar filtros" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(5);
});

test("el menú lateral se recorre con flechas, Inicio y Fin", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/cases");
  const links = page.locator("aside nav[aria-label='Principal'] a");
  await links.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(links.nth(1)).toBeFocused();
  await page.keyboard.press("End");
  await expect(links.last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(links.first()).toBeFocused();
});

test("el diálogo se cierra con Escape y devuelve el foco al botón", async ({
  page,
}) => {
  await page.goto("/cases");
  const trigger = page.getByRole("button", { name: "Nuevo expediente" });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("los menús y el panel del expediente se manejan con el teclado", async ({
  page,
}) => {
  await page.goto("/cases/exp0");
  const more = page.getByRole("button", { name: "Más acciones" });
  await more.focus();
  await page.keyboard.press("Enter");
  const edit = page.getByRole("menuitem", { name: "Editar expediente" });
  await expect(edit).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();

  const share = page.getByRole("button", { name: "Compartir", exact: true });
  await share.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(share).toBeFocused();
});

test("la lista ordena en los dos sentidos y un hecho clave abre su pasaje", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto("/cases");
  const header = page.getByRole("columnheader", { name: "Próximo plazo" });
  const first = page.locator("tbody a[data-row]").first();
  await expect(header).toHaveAttribute("aria-sort", "ascending");
  const name = await first.textContent();
  await header.getByRole("button").click();
  await expect(header).toHaveAttribute("aria-sort", "descending");
  await expect(first).not.toHaveText(name!);
  await page.goto("/cases/plaza/summary");
  await page.getByRole("button", { name: "Fuente 4" }).click();
  await expect(page.locator(".dc-reader mark")).toContainText(
    "tres meses de renta vigente",
  );
});

test("Registrar pago pregunta y deja el paso en la actividad", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto("/cases/nordhaven/summary");
  const pay = page.getByRole("button", { name: "Registrar pago" });
  await pay.click();
  await page
    .getByRole("button", { name: "Confirmar", exact: true })
    .last()
    .click();
  await expect(page.getByText("Pago registrado")).toBeVisible();
  await expect(pay).toHaveCount(0);
  await page.goto("/cases/nordhaven/activity");
  await expect(page.getByText("registró el pago de").first()).toBeVisible();
});

test("en el teléfono los archivos de un expediente no se enciman", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cases/plaza/docs");
  const row = page
    .getByRole("row")
    .filter({ hasText: "Contrato de arrendamiento" });
  const name = (await row.locator("td.mx-name").boundingBox())!;
  const state = (await row.getByText("Verificada").boundingBox())!;
  expect(name.width).toBeGreaterThan(180);
  expect(name.x + name.width).toBeLessThanOrEqual(state.x);
  expect(state.x + state.width).toBeLessThanOrEqual(390);
});

test("en el teléfono la primera columna de Expedientes se queda fija", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cases");
  const first = page.locator(".mx-matters tbody td").first();
  await first.waitFor();
  const left = (await first.boundingBox())!.x;
  await page.locator(".mx-scroll").evaluate((e) => (e.scrollLeft = 300));
  expect((await first.boundingBox())!.x).toBe(left);
  expect(
    await page
      .locator(".mx-list")
      .evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBe(0);
});

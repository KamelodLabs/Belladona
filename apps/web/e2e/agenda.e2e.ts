import { expect, test, type Page } from "@playwright/test";
import { agendaCanon, agendaPrefs, NOW } from "../src/features/agenda/fixtures";
import { dataKey, type DB } from "../src/features/overview/model";
import { withRecords } from "../src/features/overview/seed-records";

test.use({ timezoneId: "America/Mexico_City" });

/** The sample agenda of the design, with the reader changed by `prefs`. */
async function open(page: Page, path = "/calendar", prefs = {}) {
  await page.clock.setFixedTime(new Date(NOW));
  await page.addInitScript(
    ([key, data]) => {
      if (!sessionStorage.getItem("seeded")) localStorage.setItem(key!, data!);
      sessionStorage.setItem("seeded", "1");
    },
    [
      dataKey,
      JSON.stringify(
        withRecords({
          items: agendaCanon(),
          prefs: { ...agendaPrefs, alerts: "Desactivar", ...prefs },
        }),
      ),
    ],
  );
  await page.goto(path);
  await expect(page.locator("main .ag")).toBeVisible();
}
const stored = (page: Page, name: string) =>
  page.evaluate(
    ([key, name]) =>
      (JSON.parse(localStorage.getItem(key!)!) as DB).items.find(
        (i) => i.kind === "task" && i.name === name,
      ),
    [dataKey, name],
  );
const row = (page: Page, name: string) =>
  page.locator(".ag-list button[data-row]").filter({ hasText: name });

test("una propuesta se confirma a mano y Escape cierra el panel", async ({
  page,
}) => {
  await open(page);
  const name = "Informe justificado: vence el plazo de la autoridad";
  await expect(page.locator(".ag-pending")).toHaveText("Sin confirmar: 5");
  await row(page, name).focus();
  await page.keyboard.press("Enter");
  const panel = page.locator(".ag-panel");
  await expect(panel).toContainText("Sin confirmar no se envían recordatorios");
  await panel.getByRole("button", { name: "Confirmar" }).click();
  await expect(panel.getByText("Confirmado", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".ag-pending")).toHaveText("Sin confirmar: 4");
  expect(await stored(page, name)).toMatchObject({ confirmed: true });
});

test("Lector y externo no pueden escribir", async ({ page }) => {
  await open(page, "/calendar?deadline=a-contestacion", { role: "Lector" });
  await expect(page.getByRole("button", { name: "Nuevo" })).toBeDisabled();
  await expect(page.locator(".ag-subscribe")).toBeDisabled();
  await expect(page.locator(".ag-panel")).toBeVisible();
  await expect(page.locator(".ag-panel-foot")).toHaveCount(0);
  await page.goto("/calendar?new=1");
  await expect(page.locator(".ag-create")).toHaveCount(0);
});

test("un externo sin asuntos compartidos no ve fechas", async ({ page }) => {
  await open(page, "/calendar?recalc=r-notificacion", {
    external: "Sí",
    name: "Persona Ajena",
    email: "ajena@example.test",
  });
  await expect(page.locator(".ag-list button[data-row]")).toHaveCount(0);
  await expect(page.locator(".ag-recalc")).toHaveCount(0);
});

test("con regla se propone una fecha y sin regla se fija a mano", async ({
  page,
}) => {
  await open(page, "/calendar?new=1");
  const sentence = page.getByLabel("Describe la fecha");
  const create = page.getByRole("button", { name: "Crear plazo" });
  await sentence.fill("Contestación nueva Nébula, notificada 5 ene");
  await expect(page.locator(".ag-proposal")).toContainText("jue 28 ene 2027");
  await create.click();
  expect(await stored(page, "Contestación nueva Nébula")).toMatchObject({
    date: "2027-01-28",
    confirmed: false,
    deadline: { source: "calculated" },
  });
  await page.goto("/calendar?new=1");
  await sentence.fill("Respuesta Marca LUMBRE, notificada 11 ene");
  await expect(page.locator(".ag-nocover")).toContainText(
    "No se calculará una fecha",
  );
  await page.getByLabel("Fecha de vencimiento (manual)").fill("25 ene 2027");
  await create.click();
  expect(await stored(page, "Respuesta Marca LUMBRE")).toMatchObject({
    date: "2027-01-25",
    deadline: { source: "manual" },
  });
});

test("solo las propuestas aceptadas entran a la agenda", async ({ page }) => {
  await open(page, "/calendar?proposals=g-acuerdo-8");
  await page.getByRole("button", { name: "Aceptar seleccionadas (5)" }).click();
  await expect(page.locator(".ag-proposals h2")).toContainText(
    "1 fecha por revisar",
  );
  await page.getByRole("button", { name: "Agenda" }).last().click();
  await expect(row(page, "Designar perito")).toHaveCount(1);
  await expect(row(page, "Presentar interrogatorio")).toHaveCount(0);
});

test("recalcular no cambia nada hasta aplicar", async ({ page }) => {
  await open(page, "/calendar?recalc=r-calendario");
  const name = "Contestación de demanda (15 días hábiles)";
  await page.getByRole("button", { name: "Cancelar" }).click();
  expect(await stored(page, name)).toMatchObject({ date: "2027-01-28" });
  await page.goto("/calendar?recalc=r-calendario");
  await page.getByRole("button", { name: /^Aplicar/ }).click();
  expect(await stored(page, name)).toMatchObject({
    date: "2027-01-29",
    confirmed: false,
  });
});

test("en la semana se reserva hora sin puntero", async ({ page }) => {
  await open(page, "/calendar?view=week");
  const item = page
    .locator(".ag-unscheduled li")
    .filter({ hasText: "Preparar interrogatorio" });
  await item.getByRole("button", { name: "Reservar hora…" }).focus();
  await page.keyboard.press("Enter");
  await item.getByLabel("Día").fill("2027-01-14");
  await item.getByLabel("Hora").fill("16:00");
  await item.getByRole("button", { name: "Reservar", exact: true }).click();
  await expect(page.locator(".ag-unscheduled h2")).toHaveText(
    "Sin horario · 3",
  );
  await expect(
    page.getByRole("group", { name: "jue 14 ene" }).locator(".ag-block"),
  ).toContainText("Tarea · 16:00");
});

test("en la semana se arrastra una tarea a una hora", async ({ page }) => {
  await open(page, "/calendar?view=week");
  const grip = page.getByRole("button", { name: /^Arrastrar Preparar/ });
  const from = (await grip.boundingBox())!;
  const to = (await page
    .getByRole("group", { name: "jue 14 ene" })
    .boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + 5);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 5, { steps: 4 });
  await page.mouse.move(to.x + 60, to.y + 8 * 48 + 8, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator(".ag-unscheduled h2")).toHaveText(
    "Sin horario · 3",
  );
});

test.describe("en otra zona", () => {
  test.use({ timezoneId: "Europe/Madrid" });
  test("una hora de la tarde en México cae al día siguiente", async ({
    page,
  }) => {
    await open(page, "/calendar", { zone: "Europe/Madrid" });
    // 17:00 of the 12th in Mexico is 00:00 of the 13th in Madrid.
    const late = row(page, "Revisar Addendum");
    await expect(late).toContainText("00:00");
    await expect(page.locator('section[data-group="tomorrow"]')).toContainText(
      "Revisar Addendum",
    );
  });
});

test("Alt P abre el plazo nuevo y el enlace privado se regenera", async ({
  page,
}) => {
  await open(page);
  await page.keyboard.press("Alt+p");
  await expect(page.getByLabel("Describe la fecha")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".ag-create")).toHaveCount(0);
  await page.getByRole("button", { name: "Suscribirse al calendario" }).click();
  const link = page.getByLabel("Enlace del calendario");
  const first = await link.inputValue();
  await page.getByRole("button", { name: "Regenerar enlace" }).click();
  await expect(link).not.toHaveValue(first);
});

test("en el teléfono la lista empieza en hoy y lo vencido sigue arriba", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.locator("[data-today] h2")).toBeInViewport();
  await expect(page.locator(".ag-phone")).toContainText("Vencido · vie 8 ene");
  await expect(page.getByRole("button", { name: "Semana" })).toHaveCount(0);
});

test("la Bandeja lleva a las fechas leídas y a lo recalculado, y la cita se marca", async ({
  page,
  context,
}) => {
  // The full sample workspace, not the small one the other specs seed.
  await context.clearCookies();
  await page.clock.setFixedTime(new Date(NOW));
  await page.goto("/calendar");
  const bell = page.getByRole("button", { name: /^Bandeja/ });
  const inbox = page.getByRole("dialog", { name: "Bandeja" });
  await bell.click();
  await inbox.getByRole("button", { name: "Revisar cambio" }).first().click();
  const dialog = page.locator(".ag-recalc");
  await dialog.getByRole("button", { name: "Aplicar 2 cambios" }).click();
  await expect(dialog).toHaveCount(0);
  await bell.click();
  // Its notice left with it; the calendar one still waits.
  await expect(
    inbox.getByRole("button", { name: "Revisar cambio" }),
  ).toHaveCount(1);
  await inbox.getByRole("button", { name: "Revisar fechas" }).click();
  await page.getByRole("button", { name: "pág. 1" }).first().click();
  await expect(page.locator(".dc-reader mark")).toContainText(
    "dése vista a la parte actora",
  );
  await page.goto("/calendar?deadline=a-contestacion");
  await page
    .locator(".ag-panel")
    .getByRole("button", { name: /Acuerdo de admisión.*pág\. 3/ })
    .click();
  await expect(page.locator(".dc-reader mark")).toContainText("QUINCE DÍAS");
});

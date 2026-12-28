// Plan and usage: the paid reset, a refused card and the weekly reset.
import { expect, test, type Page } from "@playwright/test";
import { demos } from "../src/features/agent/demo";
import { dataKey } from "../src/features/overview/model";
import { usageCanon } from "../src/features/usage/fixtures";

test.use({ timezoneId: "America/Mexico_City" });

/** A run stopped by the limit, and the usage the workspace reports. */
async function seed(p: Page, now: string, usage = usageCanon()) {
  await p.clock.setFixedTime(new Date(now + "-06:00"));
  await p.goto("/assistant");
  await expect(p.getByLabel("Consulta", { exact: true })).toBeVisible();
  await p.evaluate(
    ({ key, events, usage }) => {
      const db = JSON.parse(localStorage.getItem(key)!);
      db.items.unshift({
        id: "demo",
        kind: "chat",
        name: "Cronología del arbitraje",
        at: Date.now() - 2 * 3_600_000,
        matter: "exp0",
        ids: [],
        messages: [{ q: "Arma la cronología", a: "", events }],
      });
      db.items.find((d: { id: string }) => d.id === "usage").data = usage;
      localStorage.setItem(key, JSON.stringify(db));
    },
    {
      key: dataKey,
      events: demos.pausado.events,
      usage,
    },
  );
  await p.goto("/assistant/demo");
}

const stored = (p: Page) =>
  p.evaluate(
    (key) =>
      JSON.parse(localStorage.getItem(key)!).items.find(
        (d: { id: string }) => d.id === "usage",
      ).data,
    dataKey,
  );

test("un doble clic compra una vez y reanuda ese trabajo", async ({ page }) => {
  await seed(page, "2027-01-13T10:40:00", { ...usageCanon(), used: 100 });
  await page.getByRole("button", { name: "Restablecer uso · USD 45" }).click();
  const dialog = page.getByRole("dialog", { name: "Restablecer uso" });
  await expect(dialog).toContainText(
    "Se restablece el miércoles 20 ene a las 10:40",
  );
  await dialog
    .getByRole("button", { name: "Restablecer uso · USD 45" })
    .dblclick();
  await expect(page.getByText("Uso restablecido · USD 45")).toBeVisible();
  await expect(page.getByText("Continuó donde se quedó")).toBeVisible();
  await expect.poll(async () => (await stored(page)).used).toBe(0);
  expect((await stored(page)).resets).toHaveLength(1);
});

test("una tarjeta rechazada no cobra ni cambia el uso", async ({ page }) => {
  const usage = { ...usageCanon(), used: 100 };
  usage.card = { ...usage.card!, refuses: true };
  await seed(page, "2027-01-13T10:40:00", usage);
  await page.getByRole("button", { name: "Restablecer uso · USD 45" }).click();
  const dialog = page.getByRole("dialog", { name: "Restablecer uso" });
  await dialog
    .getByRole("button", { name: "Restablecer uso · USD 45" })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "No se hizo ningún cobro",
  );
  await expect(
    dialog.getByRole("button", { name: "Reintentar · USD 45" }),
  ).toBeVisible();
  expect((await stored(page)).used).toBe(100);
});

test("tras el restablecimiento semanal nada se reanuda solo", async ({
  page,
}) => {
  await seed(page, "2027-01-18T10:00:00");
  await expect(page.locator(".agTurn")).toHaveAttribute("data-phase", "paused");
  await page.getByRole("button", { name: /^Bandeja/ }).click();
  const inbox = page.getByRole("dialog", { name: "Bandeja" });
  await inbox.getByRole("button", { name: "Reanudar todos" }).click();
  await expect(page.getByText("Continuó donde se quedó")).toBeVisible();
});

test("el plan muestra los precios y el menú de cuenta el uso", async ({
  page,
}) => {
  await page.goto("/firm/settings/plan?view=plans");
  for (const price of ["USD 100", "USD 250", "USD 600"])
    await expect(
      page.locator(".us-plans strong", { hasText: price }),
    ).toHaveCount(1);
  await page.goto("/firm/settings/plan");
  await expect(
    page.getByRole("table", { name: "Uso por persona" }),
  ).toBeVisible();
  await page.locator(".appAccount").click();
  await expect(page.getByRole("menu", { name: "Cuenta" })).toContainText(
    "Uso del despacho",
  );
});

test("hablar con ventas pide confirmación y lo registra aquí", async ({
  page,
}) => {
  await page.goto("/firm/settings/plan?view=plans");
  await page.getByRole("button", { name: "Hablar con ventas" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator(".toast")).toContainText("registrada");
});

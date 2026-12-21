import { test, expect } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

test("serie mensual, excepción, cambio de zona y conflicto", async ({
  page,
}) => {
  await page.goto("/calendar");
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const dialog = page.getByRole("dialog"),
    date = dialog.locator("[name=date]"),
    zone = dialog.locator("[name=zone]");
  const tasks = () =>
    page.evaluate(
      (key) =>
        (JSON.parse(localStorage.getItem(key)!) as DB).items
          .filter((t) => t.series)
          .sort((a, b) => a.date!.localeCompare(b.date!)),
      dataKey,
    );
  await press("Nueva tarea");
  await dialog.getByLabel("Nombre", { exact: true }).fill("Cierre de mes");
  await zone.selectOption("America/Tijuana");
  await date.fill("2026-03-08T02:30");
  await press("Crear");
  await expect(dialog.getByRole("alert")).toContainText("inexistente");
  await date.fill("2026-11-01T01:30");
  await press("Crear");
  await expect(dialog.getByRole("alert")).toContainText("ambigua");
  await dialog.getByLabel("Hora repetida").selectOption("1");
  await date.fill("2026-12-31T10:00");
  await dialog.getByLabel("Repetir").selectOption("Mensual");
  await dialog.getByLabel("Total de fechas").fill("3");
  await press("Crear");
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Cierre de mes", exact: true }),
  ).toHaveCount(3);
  expect((await tasks()).map((t) => t.date)).toEqual([
    "2026-12-31T10:00",
    "2027-01-31T10:00",
    "2027-02-28T10:00",
  ]);
  await press("Cierre de mes");
  await date.fill("2027-01-31T10:00");
  await press("Guardar");
  await expect(dialog.getByRole("alert")).toContainText("Conflicto");
  await date.fill("2026-12-31T11:00");
  await press("Guardar");
  await expect(dialog).toHaveCount(0);
  expect((await tasks())[1].date).toBe("2027-01-31T10:00");
  await press("Cierre de mes");
  await zone.selectOption("UTC");
  await dialog.getByLabel("Aplicar a").selectOption("series");
  await press("Guardar");
  await expect(dialog).toHaveCount(0);
  expect((await tasks()).map((t) => t.zone)).toEqual(["UTC", "UTC", "UTC"]);
  await press("Kanban");
  await expect(
    page.locator(".task").filter({ hasText: "Cierre de mes" }).first(),
  ).toContainText("Mensual");
});

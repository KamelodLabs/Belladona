import { test, expect } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

test("los vencimientos son neutros y solo avisan cuando hace falta", async ({
  page,
}) => {
  await page.goto("/cases");
  const due = page.locator("tbody td[data-caption=Vencimiento] .due");
  const urgency = await due.evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-urgency")),
  );
  expect(urgency).toContain("today");
  expect(urgency).toContain("none");
  const colors = await due.evaluateAll((els) =>
    els.map((e) => [e.getAttribute("data-urgency"), getComputedStyle(e).color]),
  );
  const neutral = colors.find(([u]) => u === "none")![1];
  const urgent = colors.find(([u]) => u === "today")![1];
  expect(urgent).not.toBe(neutral);
  expect(neutral).not.toBe("rgb(0, 102, 204)");
});

test("cada expediente muestra el icono de su materia", async ({ page }) => {
  await page.goto("/cases");
  const icons = await page
    .locator("tbody .tile svg")
    .evaluateAll((els) => els.map((e) => e.getAttribute("class")));
  expect(new Set(icons).size).toBeGreaterThan(3);
});

test("la ficha separa los datos y no duplica cliente ni responsable", async ({
  page,
}) => {
  await page.goto("/cases/exp0");
  const meta = page.locator(".meta");
  await expect(meta).toContainText("Mercantil");
  const separators = await meta
    .locator("span:not(.pill)")
    .evaluateAll((els) =>
      els.map((e) => getComputedStyle(e, "::before").content),
    );
  expect(separators).toEqual(["none", '"·"', '"·"']);
  const brief = page.locator(".caseBrief");
  await expect(brief.getByText("Responsable", { exact: true })).toBeVisible();
  await expect(brief.getByText("Cliente", { exact: true })).toBeVisible();
  await expect(
    page.locator("article").getByText("Responsable", { exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("main").getByText("Ana Torres")).toHaveCount(1);
});

test("el indicador de las pestañas se desliza a la pestaña activa", async ({
  page,
}) => {
  await page.goto("/cases/exp0");
  const tabs = page.locator(".tabs");
  await expect(tabs).toHaveAttribute("data-indicator", "");
  const left = () => tabs.evaluate((e) => e.style.getPropertyValue("--tab-l"));
  const first = await left();
  await tabs.getByRole("link", { name: "Actividad" }).click();
  await expect(page).toHaveURL(/activity$/);
  await expect.poll(left).not.toBe(first);
});

test("un espacio sin expedientes invita a crear el primero", async ({
  page,
}) => {
  await page.goto("/onboarding");
  await page.getByText("Configurar después").click();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    db.items = db.items.filter((d) => d.kind === "member");
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await page.goto("/cases");
  const empty = page.locator(".empty");
  await expect(empty).toHaveAttribute("data-variant", "first-run");
  await expect(empty).toContainText("Aún no tienes expedientes");
  await expect(
    empty.getByRole("button", { name: "Crear mi primer expediente" }),
  ).toBeVisible();
});

test("una búsqueda sin coincidencias no se presenta como primer uso", async ({
  page,
}) => {
  await page.goto("/cases");
  await page.getByPlaceholder("Buscar expediente").fill("zzzz");
  const empty = page.locator(".empty");
  await expect(empty).toHaveAttribute("data-variant", "no-results");
  await expect(empty).toContainText("Sin resultados");
  await empty.getByRole("button", { name: "Restablecer filtros" }).click();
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

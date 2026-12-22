import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

const press = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
const edit = (p: Page, change: (db: DB) => void) =>
  p.evaluate(
    ([key, source]) => {
      const db = JSON.parse(localStorage.getItem(key)!) as DB;
      new Function("db", source)(db);
      localStorage.setItem(key, JSON.stringify(db));
    },
    [dataKey, "(" + change.toString() + ")(db)"] as const,
  );
async function review(p: Page, name = "Riesgos") {
  await p.goto("/reviews/new");
  await p.locator("input[name=name]").fill(name);
  await p.locator(".checklist button").first().click();
  await press(p, "Crear revisión");
}
async function run(p: Page) {
  await press(p, "Ejecutar");
  await expect(
    p.locator(".reviewCell[data-status=done]").first(),
  ).toBeVisible();
  await expect(
    p.getByRole("button", { name: "Ejecutar", exact: true }),
  ).toBeVisible();
}
const cell = (p: Page, r: number, c: number) =>
  p.locator(`[role=gridcell][data-row="${r}"][data-col="${c}"]`);

test("primera visita: una promesa, una acción y sin búsqueda", async ({
  page: p,
}) => {
  await p.goto("/reviews");
  await expect(
    p.getByRole("heading", { name: "Crea tu primera revisión" }),
  ).toBeVisible();
  await expect(p.locator(".find")).toHaveCount(0);
  await expect(p.getByText("Sin resultados")).toHaveCount(0);
  await expect(p.locator("main .primary")).toHaveCount(1);
  await p.locator("main .primary").click();
  await expect(p).toHaveURL(/reviews\/new$/);

  await edit(p, (db) => {
    db.items = db.items.filter((d) => d.kind !== "guide");
  });
  await p.goto("/guides");
  await expect(
    p.getByRole("heading", { name: "Crea tu primera guía" }),
  ).toBeVisible();
  await expect(p.locator(".find")).toHaveCount(0);
  await expect(p.getByText("Sin resultados")).toHaveCount(0);

  await edit(p, (db) => {
    db.items = db.items.filter((d) => d.kind !== "doc");
  });
  await p.goto("/compare");
  await expect(
    p.getByRole("heading", { name: "Aún no hay documentos que comparar" }),
  ).toBeVisible();
  await expect(
    p.getByRole("link", { name: "Ir a la Biblioteca" }),
  ).toBeVisible();
});

test("Sin resultados solo aparece cuando una búsqueda no encuentra nada", async ({
  page: p,
}) => {
  await review(p);
  await p.goto("/reviews");
  const find = p.getByLabel("Buscar revisión o expediente");
  await expect(find).toBeVisible();
  await find.fill("zzzz");
  await expect(p.getByText("Sin resultados")).toBeVisible();
  await find.fill("Riesgos");
  await expect(p.getByText("Sin resultados")).toHaveCount(0);
});

test("la tabla se llena celda por celda y es una rejilla accesible", async ({
  page: p,
}) => {
  await review(p);
  await press(p, "Ejecutar");
  await expect(
    p.locator(".reviewCell[data-status=generating] .skeleton").first(),
  ).toBeVisible();
  await expect(p.locator(".reviewGrid")).toHaveAttribute("aria-busy", "true");
  await expect(
    p.locator(".reviewCell[data-status=done]").first(),
  ).toContainText("doce meses");
  await expect(p.locator(".reviewGrid")).toHaveAttribute("aria-busy", "false");
  await expect(p.locator(".reviewCell[data-status=generating]")).toHaveCount(0);
  for (const [selector, edge] of [
    ["thead th", "top"],
    ["tbody th", "left"],
  ] as const)
    expect(
      await p
        .locator(".reviewGrid " + selector)
        .first()
        .evaluate((el, e) => {
          const s = getComputedStyle(el);
          return [s.position, s[e]];
        }, edge),
    ).toEqual(["sticky", "0px"]);
  await expect(p.getByRole("grid")).toBeVisible();
  await expect(p.getByRole("columnheader")).toHaveCount(5);
  await expect(p.getByRole("rowheader").first()).toContainText("Contrato");
  await expect(p.locator(".reviewCell .flag").first()).toHaveText(
    /Conforme|Revisar|Riesgo|Sin dato/,
  );
  const { violations } = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("el teclado recorre la rejilla, abre con Enter y cierra con Escape", async ({
  page: p,
}) => {
  await review(p);
  await run(p);
  await cell(p, 0, 0).focus();
  await p.keyboard.press("ArrowRight");
  await expect(cell(p, 0, 1)).toBeFocused();
  await p.keyboard.press("ArrowLeft");
  await p.keyboard.press("End");
  await expect(cell(p, 0, 3)).toBeFocused();
  await p.keyboard.press("Home");
  await p.keyboard.press("Enter");
  const panel = p.getByLabel(/^Detalle · /);
  await expect(panel).toBeFocused();
  await expect(panel).toContainText("Razonamiento");
  await expect(panel).toContainText("Cita");
  await p.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(cell(p, 0, 0)).toBeFocused();
});

test("la cita se resalta en la fuente y las correcciones dejan historial", async ({
  page: p,
}) => {
  await review(p);
  await run(p);
  await p.locator(".reviewCell.open").first().click();
  await press(p, "Ver fuente completa");
  await expect(p.locator("dialog mark")).toContainText("doce meses");
  await p.keyboard.press("Escape");
  for (const value of ["Doce meses", "12 meses"]) {
    await press(p, "Corregir");
    await p.locator("dialog textarea").fill(value);
    await press(p, "Guardar");
  }
  await expect(p.locator(".reviewCell.open").first()).toContainText("12 meses");
  await p
    .locator("summary", { hasText: "Historial de correcciones · 2" })
    .click();
  const log = p.locator(".corrections li");
  await expect(log.first().locator("del")).toHaveText("Doce meses");
  await expect(log.first().locator("ins")).toHaveText("12 meses");
  await expect(log.nth(1).locator("del")).toContainText("doce meses");
});

test("columnas: preajustes, mover y eliminar conservan lo que sigue", async ({
  page: p,
}) => {
  await review(p);
  await run(p);
  await press(p, "+ Columna");
  await expect(p.getByRole("button", { name: "+ Vigencia" })).toHaveCount(0);
  await press(p, "+ Ley aplicable");
  await expect(p.getByRole("columnheader")).toHaveCount(6);
  const titles = () =>
    p
      .locator(".reviewGrid thead th .reviewHead > :first-child")
      .allTextContents();
  expect(await titles()).toEqual([
    "Vigencia",
    "Renovación",
    "Penalización",
    "Jurisdicción",
    "Ley aplicable",
  ]);
  await p.getByRole("button", { name: "Editar columna Vigencia" }).click();
  await press(p, "Mover a la derecha");
  await press(p, "Guardar columna");
  expect((await titles()).slice(0, 2)).toEqual(["Renovación", "Vigencia"]);
  await expect(cell(p, 0, 1)).toContainText("doce meses");
  await p.getByRole("button", { name: "Editar columna Vigencia" }).click();
  await press(p, "Eliminar columna");
  await press(p, "Confirmar");
  expect(await titles()).not.toContain("Vigencia");
});

test("volver a ejecutar una columna o una fila, filtrar por estado y exportar", async ({
  page: p,
}) => {
  await review(p);
  await run(p);
  await p.locator(".reviewCell.open").first().click();
  await press(p, "Corregir");
  await p.locator("dialog textarea").fill("Corregida");
  await press(p, "Guardar");
  await press(p, "Cerrar");
  await expect(p.locator(".reviewCell").first()).toContainText("Corregida");
  await p
    .getByRole("button", { name: "Volver a ejecutar la columna Vigencia" })
    .click();
  await press(p, "Confirmar");
  await expect(p.locator(".reviewCell").first()).toContainText("doce meses");
  await p.getByRole("button", { name: /^Volver a ejecutar la fila/ }).click();
  await expect(
    p.locator(".reviewCell[data-status=done]").first(),
  ).toBeVisible();

  await p.getByLabel("Estado").selectOption("red");
  await expect(p.locator("tbody tr")).toHaveCount(0);
  await p.getByLabel("Estado").selectOption("todas");
  await expect(p.locator("tbody tr")).toHaveCount(1);

  const download = p.waitForEvent("download");
  await p.getByRole("button", { name: "Exportar CSV" }).click();
  const text = await readFile(await (await download).path(), "utf8");
  expect(text).toContain('"Vigencia · Estado"');
  expect(text).toMatch(/"(Conforme|Revisar|Riesgo|Sin dato)"/);
});

test("cancelar un análisis restaura la revisión anterior con sus correcciones", async ({
  page: p,
}) => {
  await review(p);
  await run(p);
  await p.locator(".reviewCell.open").first().click();
  await press(p, "Corregir");
  await p.locator("dialog textarea").fill("Corregida");
  await press(p, "Guardar");
  await press(p, "Cerrar");
  await press(p, "Ejecutar");
  await press(p, "Confirmar");
  await press(p, "Cancelar análisis");
  await expect(p.locator(".reviewCell").first()).toContainText("Corregida");
  await p.reload();
  await expect(p.locator(".reviewCell").first()).toContainText("Corregida");
});

test("una celda con error se reintenta y se completa", async ({ page: p }) => {
  await p.goto("/library");
  await p.locator(".files").waitFor();
  await edit(p, (db) => {
    db.items.push({
      id: "vacio",
      kind: "doc",
      name: "Escaneo.pdf",
      text: "",
      at: Date.now(),
      matter: "exp0",
    } as DB["items"][number]);
  });
  await p.goto("/reviews/new");
  await p.locator("input[name=name]").fill("Con error");
  await p.getByRole("button", { name: /Escaneo/ }).click();
  await press(p, "Crear revisión");
  await press(p, "Ejecutar");
  const failed = p.locator(".reviewCell[data-status=error]").first();
  await expect(failed).toContainText("no tiene texto legible");
  await expect(
    p.getByRole("button", { name: "Ejecutar", exact: true }),
  ).toBeVisible();
  await edit(p, (db) => {
    db.items.find((d) => d.id === "vacio")!.text = "Vigencia de doce meses.";
  });
  await p.reload();
  await cell(p, 0, 0).focus();
  await p.keyboard.press("Enter");
  await expect(
    p.locator(".reviewCell[data-status=done]").first(),
  ).toContainText("doce meses");
});

test("la guía muestra posiciones del despacho frente al contrato", async ({
  page: p,
}) => {
  await p.goto("/guides");
  await p.locator(".directCard h2 a").first().click();
  await expect(p.locator(".positionCard")).toHaveCount(3);
  await press(p, "Ejecutar");
  await expect(p).toHaveURL(/reviews\/new\?matter=/);
  await p.locator(".checklist button").first().click();
  await press(p, "Crear revisión");
  await run(p);
  await p
    .getByRole("button", { name: "Editar columna Penalización" })
    .waitFor();
  await cell(p, 0, 0).locator(".open").click();
  const compare = p.locator(".guideCompare");
  await expect(compare.locator(".positionCard")).toHaveCount(2);
  await expect(compare).toContainText("Posición del despacho");
  await expect(compare).toContainText("Máximo 5 %");
  await expect(compare.locator(".flag")).toHaveText("Riesgo");
});

test("comparar: tarjetas por cambio con progreso de decisiones", async ({
  page: p,
}) => {
  await p.goto("/compare/doc0/doc0");
  await expect(p.locator(".changeCard").first()).toBeVisible();
  await expect(p.getByLabel("Cambios revisados")).toHaveJSProperty("value", 0);
  await p
    .locator(".changeCard")
    .first()
    .getByRole("button", { name: "Aceptar" })
    .click();
  await expect(p.getByLabel("Cambios revisados")).toHaveJSProperty("value", 1);
  await expect(
    p.locator(".changeCard").first().getByRole("button", { name: "Aceptar" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("móvil: la tabla no desborda la página y el panel cubre la parte baja", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await review(p);
  await run(p);
  await p.locator(".reviewCell.open").first().click();
  await expect(p.getByLabel(/^Detalle · /)).toBeVisible();
  expect(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

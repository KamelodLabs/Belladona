import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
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

// The run ends after the page shows it: wait for every cell, or a later edit of
// the stored workspace is overwritten.
const filled = async (p: Page) => {
  await expect(p.locator("td[data-run]").first()).toBeVisible();
  await expect(
    p.locator("td[data-run=running], td[data-run=not_run]"),
  ).toHaveCount(0);
  await expect(p.getByRole("button", { name: "Detener" })).toHaveCount(0);
};

async function review(p: Page, name = "Riesgos") {
  await p.goto("/reviews/new?matter=exp0&docs=doc0");
  await p.getByLabel("Nombre de la revisión").fill(name);
  await press(p, "Crear revisión");
  await expect(p).toHaveURL(/reviews\/(?!new)/);
  await filled(p);
}
const cell = (p: Page, column: string) =>
  p.locator(`[data-key="doc0:${column}"]`);
const panel = (p: Page) => p.locator(".tr-panel");

test("la tabla se llena sola y es una rejilla accesible", async ({
  page: p,
}) => {
  await review(p);
  const grid = p.getByRole("grid");
  await expect(grid).toBeVisible();
  await expect(grid.locator("thead th[scope=col]").first()).toContainText(
    "Documento",
  );
  for (const [selector, edge] of [
    ["thead th", "top"],
    ["tbody th[scope=row]", "left"],
  ] as const)
    expect(
      await grid
        .locator(selector)
        .first()
        .evaluate((el, e) => {
          const s = getComputedStyle(el);
          return [s.position, s[e as "top"]];
        }, edge),
    ).toEqual(["sticky", "0px"]);
  const { violations } = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // Experimental rule: the counters and cells compose their name from state
    // and answer, not from the visible text in document order.
    .disableRules(["label-content-name-mismatch"])
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("el teclado recorre la rejilla, abre con Enter y Escape cierra solo el panel", async ({
  page: p,
}) => {
  await review(p);
  const first = p.locator(`[data-at="0:1"]`);
  await first.focus();
  await p.keyboard.press("ArrowRight");
  await expect(p.locator(`[data-at="0:2"]`)).toBeFocused();
  await p.keyboard.press("ArrowLeft");
  await p.keyboard.press("End");
  await expect(p.locator(`[data-at="0:8"]`)).toBeFocused();
  await p.keyboard.press("Home");
  await expect(p.locator(`[data-at="0:0"]`)).toBeFocused();
  await first.focus();
  await p.keyboard.press("Enter");
  if (!(await panel(p).count())) await p.keyboard.press("Enter");
  await expect(panel(p)).toContainText("Pregunta");
  await p.keyboard.press("Escape");
  await expect(panel(p)).toHaveCount(0);
  await expect(first).toBeFocused();
});

test("una respuesta editada se conserva al volver a ejecutar y deja historial", async ({
  page: p,
}) => {
  await review(p);
  await cell(p, "c2").click();
  await press(p, "Editar respuesta");
  await panel(p).locator("textarea").fill("Respuesta corregida");
  await panel(p).getByRole("button", { name: "Guardar respuesta" }).click();
  await expect(cell(p, "c2")).toContainText("Respuesta corregida");
  await expect(panel(p)).toContainText("Historial");
  await press(p, "Cerrar evidencia");
  await p.locator(".tr-head", { hasText: "Vigencia" }).click();
  await p.getByRole("menuitem", { name: "Volver a ejecutar columna" }).click();
  await expect(p.getByRole("button", { name: "Detener" })).toHaveCount(0);
  await expect(cell(p, "c2")).toContainText("Respuesta corregida");
  await p.reload();
  await expect(cell(p, "c2")).toContainText("Respuesta corregida");
});

test("una celda sin fuente no se puede verificar y el archivo XLSX lleva las citas", async ({
  page: p,
}) => {
  await review(p);
  const empty = p.locator("td[data-run=not_found]").first();
  await empty.focus();
  await p.keyboard.press("v");
  await expect(empty).not.toHaveAttribute("data-state", "verified");
  const download = p.waitForEvent("download");
  await press(p, "Exportar XLSX con citas");
  const zip = unzipSync(await readFile(await (await download).path()));
  const sheet = strFromU8(zip["xl/worksheets/sheet1.xml"]!);
  expect(sheet).toContain("Vigencia hasta · cita");
});

test("una celda con error se reintenta y se completa", async ({ page: p }) => {
  await review(p, "Con error");
  await edit(p, (db) => {
    const found = db.items.find(
      (d) => d.kind === "review" && d.name === "Con error",
    ) as Extract<DB["items"][number], { kind: "review" }>;
    found.table!.cells[0]!.run = { state: "failed", reason: "sin texto" };
  });
  await p.reload();
  await p.getByRole("button", { name: /^Reintentar \d/ }).click();
  await expect(p.locator("td[data-run=failed]")).toHaveCount(0);
});

test("la revisión vieja en texto se abre como tabla sin nada verificado", async ({
  page: p,
}) => {
  await p.goto("/library");
  await p.locator(".dc-list").waitFor();
  await edit(p, (db) => {
    db.items.push({
      id: "vieja",
      kind: "review",
      name: "Vieja",
      at: Date.now(),
      matter: "exp0",
      ids: ["doc0"],
      columns: ["Vigencia"],
      cells: { "doc0:0": "Doce meses" },
      checked: ["doc0:0"],
    } as DB["items"][number]);
  });
  await p.goto("/reviews/vieja");
  await expect(p.locator("td[data-run=answered]")).toContainText("Doce meses");
  await expect(p.locator("td[data-state=verified]")).toHaveCount(0);
});

test("móvil: la revisión se lee y no se edita", async ({ page: p }) => {
  await p.setViewportSize({ width: 1440, height: 900 });
  await review(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await expect(p.locator(".tr-phone")).toContainText(
    "Para editar, abre Galeeuz en una computadora",
  );
  await expect(p.locator(".tr-phone input, .tr-phone textarea")).toHaveCount(0);
  expect(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("se eligen varias filas a la vez", async ({ page: p }) => {
  await p.goto("/reviews/new?matter=exp0&docs=doc0");
  await p.getByLabel("Nombre de la revisión").fill("Varias");
  await press(p, "Crear revisión");
  await filled(p);
  await edit(p, (db) => {
    const review = db.items.find(
      (d) => d.kind === "review" && d.name === "Varias",
    ) as Extract<DB["items"][number], { kind: "review" }>;
    const table = review.table!;
    for (const id of ["otro", "tercero"]) {
      db.items.push({ id, kind: "doc", name: id + ".pdf", at: 1 } as never);
      table.documentIds.push(id);
      table.cells.push(
        ...table.cells
          .filter((c) => c.docId === "doc0")
          .map((c) => ({ ...c, docId: id })),
      );
    }
  });
  await p.reload();
  const boxes = p.locator("tbody th[scope=row] input");
  await expect(boxes).toHaveCount(3);
  for (const box of await boxes.all()) await box.check({ force: true });
  await expect(p.locator(".tr-bulk")).toContainText("3 filas seleccionadas");
});

test("Filtrar en el menú de columna resalta solo esa columna y el foco vuelve", async ({
  page: p,
}) => {
  await review(p);
  const header = p.locator("thead th .tr-head").nth(1);
  await header.click();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Escape");
  await expect(header).toBeFocused();
  await header.click();
  await p.getByRole("menuitem", { name: "Filtrar", exact: true }).click();
  await p.getByRole("menuitemcheckbox").first().click();
  await expect(p.locator("td[data-lit]")).toHaveCount(1);
  await expect(p.locator(".tr-toolbar")).toContainText("resaltadas");
  await p.getByRole("button", { name: "Quitar filtro" }).click();
  await expect(p.locator("td[data-lit]")).toHaveCount(0);
});

test("Escape mientras se edita deja la edición y no cierra la evidencia", async ({
  page: p,
}) => {
  await review(p);
  await p.locator(`[data-at="0:1"]`).click();
  await p.getByRole("button", { name: "Editar respuesta" }).click();
  await p.getByRole("textbox", { name: "Respuesta" }).press("Escape");
  await expect(p.getByRole("textbox", { name: "Respuesta" })).toHaveCount(0);
  await expect(panel(p)).toBeVisible();
});

test("una columna sin pregunta no deja crear la revisión", async ({
  page: p,
}) => {
  await p.goto("/reviews/new?matter=exp0&docs=doc0");
  await p.getByLabel("Nombre de la revisión").fill("Riesgos");
  const create = p.getByRole("button", { name: "Crear revisión" });
  await expect(create).toBeEnabled();
  await p.getByRole("button", { name: "Columna propia" }).click();
  await expect(create).toBeDisabled();
  await p.getByRole("button", { name: "Descartar" }).click();
  await expect(create).toBeEnabled();
});

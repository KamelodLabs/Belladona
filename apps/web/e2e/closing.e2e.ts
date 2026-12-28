import { expect, test, type Page } from "@playwright/test";
import {
  agendaCanon,
  agendaPrefs,
  NOW,
  undated,
} from "../src/features/agenda/fixtures";
import { demos } from "../src/features/agent/demo";
import { dataKey, type DB } from "../src/features/overview/model";
import { withRecords } from "../src/features/overview/seed-records";
import { commentSelection, inspector } from "./studio";

/** Changes the stored workspace of the small sample and reloads nothing. */
async function workspace(page: Page, change: (db: DB) => void) {
  await page.goto("/cases");
  await page.locator("tbody a[data-row]").first().waitFor();
  await page.evaluate(
    ([key, source]) => {
      const db = JSON.parse(localStorage.getItem(key!)!) as DB;
      new Function("db", source!)(db);
      localStorage.setItem(key!, JSON.stringify(db));
    },
    [dataKey, "(" + change.toString() + ")(db)"],
  );
}
async function review(page: Page) {
  await page.goto("/reviews/new?matter=exp0&docs=doc0");
  await page.getByLabel("Nombre de la revisión").fill("Riesgos");
  await page.getByRole("button", { name: "Crear revisión" }).click();
  await expect(page).toHaveURL(/reviews\/(?!new)/);
  await expect(page.getByRole("button", { name: "Detener" })).toHaveCount(0);
  await expect(
    page.locator("td[data-run=running], td[data-run=not_run]"),
  ).toHaveCount(0);
}

test("una columna oculta sigue oculta al recargar", async ({ page }) => {
  await review(page);
  const heads = page.locator("thead th[scope=col]");
  const all = await heads.count();
  await heads.nth(1).getByRole("button").first().click();
  await page.getByRole("menuitem", { name: "Ocultar columna" }).click();
  await expect(heads).toHaveCount(all - 1);
  await page.reload();
  await expect(heads).toHaveCount(all - 1);
  await page.getByRole("button", { name: "Mostrar todas" }).click();
  await expect(heads).toHaveCount(all);
});

test("Volver en el teléfono regresa a las revisiones del expediente", async ({
  page,
}) => {
  await review(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Volver" }).click();
  await expect(page).toHaveURL(/\/cases\/exp0\/work$/);
});

test("un Lector ve por qué no puede crear una revisión", async ({ page }) => {
  await workspace(page, (db) => {
    db.prefs.role = "Lector";
  });
  await page.goto("/reviews/new?matter=exp0&docs=doc0");
  await expect(
    page.getByRole("button", { name: "Crear revisión" }),
  ).toBeDisabled();
  await expect(page.getByText("Tu perfil es de solo lectura.")).toBeVisible();
});

test("Esc descarta el borrador de un comentario y cierra el panel", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const text = page.locator(".sheet .tiptap");
  await text.press("Control+End");
  await page.keyboard.press("Shift+Home");
  await commentSelection(page);
  const draft = page.getByLabel("Nuevo comentario");
  await draft.fill("Borrador");
  await draft.press("Escape");
  await expect(inspector(page)).toBeHidden();
  await expect(draft).toHaveCount(0);
  await expect(page.locator(".ed-panel-toggle.hasDraft")).toHaveCount(0);
});

test("un Lector pregunta y la respuesta queda, sin poder guardar notas", async ({
  page,
}) => {
  await workspace(page, (db) => {
    db.prefs.role = "Lector";
  });
  await page.goto("/assistant/exp0");
  const box = page.getByLabel("Consulta", { exact: true });
  await box.fill("¿Qué dice el contrato sobre la renta?");
  await box.press("Enter");
  await expect(page).toHaveURL(/assistant\/(?!exp0)/);
  await expect(page.locator(".agTurn")).toBeVisible();
  await page.reload();
  await expect(page.locator(".agTurn")).toBeVisible();
  await expect(
    page.getByText("¿Qué dice el contrato sobre la renta?").first(),
  ).toBeVisible();
  await box.fill("recuerda que prefiero respuestas cortas");
  await box.press("Enter");
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "puedes preguntar, no crear ni guardar",
  );
});

test("pedir cobertura desde el agente se confirma antes de registrarse", async ({
  page,
}) => {
  await workspace(
    page,
    // The events are JSON, so they can travel inside the function's source.
    new Function(
      "db",
      `db.items.unshift({id:"demo",kind:"chat",name:"Cobertura",at:Date.now(),matter:"exp0",ids:[],messages:[{q:"Plazo",a:"",events:${JSON.stringify(demos.cobertura.events)}}]})`,
    ) as (db: DB) => void,
  );
  await page.goto("/assistant/demo");
  const ask = page.getByRole("button", { name: "Pedir cobertura" });
  const dialog = page.getByRole("dialog");
  await ask.click();
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByText(/Solicitud registrada/)).toHaveCount(0);
  await ask.click();
  await dialog.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByText(/Solicitud registrada/)).toBeVisible();
});

test("la agenda marca la cobertura solo al confirmarla", async ({ page }) => {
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
          items: [...agendaCanon().filter((i) => i.id !== undated.id), undated],
          prefs: { ...agendaPrefs, alerts: "Desactivar" },
        }),
      ),
    ],
  );
  const id = undated.id;
  await page.goto("/calendar?deadline=" + id);
  const requested = () =>
    page.evaluate(
      ([key, id]) => {
        const db = JSON.parse(localStorage.getItem(key!)!) as DB;
        const task = db.items.find((i) => i.id === id);
        return task?.kind === "task" && !!task.deadline?.coverage?.requestedAt;
      },
      [dataKey, id],
    );
  const ask = page.getByRole("button", { name: "Pedir cobertura" });
  const dialog = page.getByRole("dialog");
  await ask.click();
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  expect(await requested()).toBe(false);
  await ask.click();
  await dialog.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByText(/Solicitud registrada/)).toBeVisible();
  await expect.poll(requested).toBe(true);
});

// The full workspace: the notices of the sample firm live there.
test.describe("avisos de uso, pago y lectura", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  const served = (type: "read_failed" | "payment_failed") => ({
    id: "n-" + type,
    type,
    group: "review" as const,
    values: { documento: "Acta.pdf" },
    targetId: "",
    at: Date.now(),
  });
  const rows = [
    ["read_failed", "Subir otra copia", /\/library$/],
    ["payment_failed", "Actualizar método de pago", /\/firm\/settings\/plan$/],
    ["usage_notice", "Ver uso", /\/firm\/settings\/plan$/],
    ["reset_request", "Aprobar y comprar", undefined],
  ] as const;

  for (const [type, button, address] of rows)
    test(`el aviso ${type} se abre con clic y Enter, y se archiva`, async ({
      page,
    }) => {
      await page.goto("/cases");
      await page.locator("tbody a[data-row]").first().waitFor();
      await page.evaluate(
        ([key, notices, used]) => {
          const db = JSON.parse(localStorage.getItem(key as string)!);
          const inbox = db.items.find((i: { id: string }) => i.id === "inbox");
          inbox.data.notices.push(...(notices as object[]));
          const usage = db.items.find((i: { id: string }) => i.id === "usage");
          // A reset is only offered close to the limit.
          usage.data.used = used as number;
          usage.data.request = { type: "reset", by: "di", at: Date.now() };
          localStorage.setItem(key as string, JSON.stringify(db));
        },
        [
          dataKey,
          [served("read_failed"), served("payment_failed")],
          type === "reset_request" ? 100 : 75,
        ],
      );
      const bell = page.getByRole("button", { name: /^Bandeja/ });
      const row = page.locator(`li[data-type=${type}]`);
      const arrives = async () => {
        if (address) await expect(page).toHaveURL(address);
        else
          await expect(
            page.getByRole("dialog", { name: "Restablecer uso" }),
          ).toBeVisible();
      };
      for (const open of [
        () => row.getByRole("button", { name: button }).click(),
        () => row.press("Enter"),
      ]) {
        await page.goto("/cases");
        await bell.click();
        await row.focus();
        await open();
        await arrives();
      }
      await page.goto("/cases");
      await bell.click();
      await row.press("e");
      await expect(row).toHaveCount(0);
      await page.reload();
      await bell.click();
      await expect(page.locator("li[data-type]").first()).toBeVisible();
      await expect(row).toHaveCount(0);
    });
});

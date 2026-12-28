// Behaviour of the agent that outlived the screens it used to be tested from.
import { test, expect, type Page } from "@playwright/test";
import { memberOf } from "../src/features/overview/member";
import { dataKey, type DB } from "../src/features/overview/model";

const box = (p: Page) => p.getByLabel("Consulta", { exact: true });

async function send(p: Page, question: string) {
  await box(p).fill(question);
  await box(p).press("Enter");
  await expect(p.locator(".agUser").last()).toHaveText(question);
  await expect(p.locator('.agTurn[data-phase="running"]')).toHaveCount(0, {
    timeout: 15000,
  });
}

/** Changes the stored workspace and loads it again. */
async function store(p: Page, change: { trash: boolean; jobs?: object[] }) {
  // A job belongs to whoever is using the browser.
  const member = memberOf(
    await p.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!) as DB,
      dataKey,
    ),
  );
  await p.evaluate(
    ({ key, change, member }) => {
      const db = JSON.parse(localStorage.getItem(key)!) as DB;
      db.items.find((d) => d.id === "doc0")!.trash = change.trash;
      if (change.jobs)
        db.items.push(
          ...(change.jobs as { id: string; goal: string }[]).map((job) => ({
            id: job.id,
            kind: "job" as const,
            name: job.goal,
            at: 0,
            member,
            job: job as never,
          })),
        );
      localStorage.setItem(key, JSON.stringify(db));
    },
    { key: dataKey, change, member },
  );
  await p.reload();
}

const jobs = (p: Page) =>
  p.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    return db.items.flatMap((d) => (d.kind === "job" ? [d.job] : []));
  }, dataKey);

const job = {
  id: "prueba",
  goal: "Pendientes legales",
  matter: "exp0",
  ids: ["doc0"],
  next: "2020-01-01T10:00",
  repeat: "Una vez",
};

test("una programación vencida se ejecuta una vez", async ({ page: p }) => {
  await p.goto("/assistant");
  await expect(box(p)).toBeVisible();
  await store(p, { trash: false, jobs: [job] });
  await expect.poll(async () => (await jobs(p))[0].paused).toBe(true);
  await p.reload();
  await p.goto("/library");
  await expect(p.getByText(/Informe · Pendientes legales/)).toHaveCount(1);
});

test("una ejecución sin su fuente queda en pausa y no vuelve sola", async ({
  page: p,
}) => {
  await p.goto("/assistant");
  await expect(box(p)).toBeVisible();
  await store(p, { trash: true, jobs: [job] });
  await expect.poll(async () => (await jobs(p))[0].paused).toBe(true);
  await store(p, { trash: false });
  await p.goto("/library");
  await expect(p.getByText(/Informe · Pendientes legales/)).toHaveCount(0);
  expect((await jobs(p))[0].paused).toBe(true);
});

test("la fuente elegida responde y se conserva al retomar", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  const sources = p.getByRole("button", { name: /^Fuentes:/ });
  await sources.click();
  await p
    .getByRole("menuitemcheckbox", { name: /Contrato de suministro/ })
    .first()
    .click();
  await p.keyboard.press("Escape");
  await send(p, "¿Cómo funciona la renovación?");
  await expect(p.locator(".agThread")).toContainText("30 días");
  await p.reload();
  await sources.click();
  await expect(p.getByRole("menuitemcheckbox", { checked: true })).toHaveCount(
    1,
  );
});

test("el expediente queda fijo y Nueva abre una conversación libre", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await send(p, "¿Cómo funciona la renovación?");
  await expect(p.getByRole("note", { name: /^Expediente fijo/ })).toBeVisible();
  await p.getByRole("button", { name: "Nueva conversación" }).click();
  await expect(p.getByRole("button", { name: /^Expediente:/ })).toBeVisible();
});

test("las conversaciones se filtran por expediente", async ({ page: p }) => {
  await p.goto("/assistant/exp0");
  await send(p, "¿Cómo funciona la renovación?");
  await p.goto("/assistant/all");
  const matter = p.getByRole("combobox", { name: "Expediente" });
  const rows = p.locator(".agAll .agRecent li");
  await matter.selectOption("exp1");
  await expect(rows.filter({ hasText: "renovación" })).toHaveCount(0);
  await matter.selectOption("exp0");
  await expect(rows.filter({ hasText: "renovación" })).not.toHaveCount(0);
});

test("de una respuesta salen un informe y una programación", async ({
  page: p,
}) => {
  await p.goto("/assistant");
  await send(p, "¿Cómo se renueva el contrato de suministro?");
  await expect(p.locator(".agThread")).toContainText("30 días");
  await p.reload();
  await send(p, "Ahora conviértelo en un informe");
  await expect(p.getByLabel("Abrir informe")).toBeVisible();
  await send(p, "Prográmalo cada lunes a las 9");
  const card = p.locator(".actionBox").last();
  await expect(card).toContainText("Semanal");
  await card.getByText("Pausar", { exact: true }).click();
  await expect(card).toContainText("En pausa");
  await card.getByText("Ejecutar ahora", { exact: true }).click();
  await expect(card).toContainText("Ver informe");
});

test("recuerda y olvida una preferencia desde el hilo", async ({ page: p }) => {
  await p.goto("/assistant");
  await send(p, "Prefiero respuestas en español");
  await send(p, "¿Qué recuerdas?");
  const last = p.locator(".agTurn").last();
  await expect(last).toContainText("respuestas en español");
  await send(p, "Olvida respuestas en español");
  await send(p, "¿Qué recuerdas?");
  await expect(last).toContainText("Sin notas");
});

test("el despacho abre su selector aunque solo haya uno", async ({
  page: p,
}) => {
  await p.goto("/assistant");
  await p.locator("button.appFirm").click();
  await expect(p.getByRole("menuitemradio", { checked: true })).toBeVisible();
});

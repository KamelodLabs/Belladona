import { expect, test } from "vitest";
import { row } from "./model";
import { analyze, runReview } from "./review-engine";

const doc = row("doc", "Contrato.docx", {
  text: "PRIMERA. Vigencia\nEl contrato dura doce meses.\nLa penalización será del 12 %.",
});
const empty = row("doc", "Escaneo.pdf", { text: "  " });

test("analiza una columna con respuesta, cita, razonamiento y bandera", () => {
  expect(analyze(doc, "Vigencia")).toMatchObject({
    ok: true,
    answer: "El contrato dura doce meses.",
    quote: "El contrato dura doce meses.",
    flag: "yellow",
  });
  expect(analyze(doc, "Jurisdicción")).toMatchObject({
    ok: true,
    answer: "Sin evidencia",
    flag: "grey",
  });
  expect(analyze(doc, "Penalización · Porcentaje · Máximo 5 %")).toMatchObject({
    answer: "12 %",
    flag: "red",
  });
  expect(analyze(empty, "Vigencia").ok).toBe(false);
});

async function collect(
  cells: Parameters<typeof runReview>[0]["cells"],
  signal = new AbortController().signal,
) {
  const out = [];
  for await (const e of runReview({ runId: "r", cells }, signal, {
    stagger: 0,
    duration: 0,
  }))
    out.push(e);
  return out;
}

test("la ejecución emite inicio, actualizaciones numeradas y cierre", async () => {
  const events = await collect([
    { doc, column: 0, rule: "Vigencia" },
    { doc: empty, column: 1, rule: "Renovación" },
  ]);
  expect(events.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(events[0]).toMatchObject({ type: "run_start" });
  expect(
    events
      .filter((e) => e.type === "cell_update")
      .map((e) => "status" in e && e.status)
      .sort(),
  ).toEqual(["done", "error", "generating", "generating"]);
  expect(events.at(-1)).toMatchObject({ type: "run_done", reason: "complete" });
});

test("cancelar corta la ejecución y lo declara", async () => {
  const stop = new AbortController();
  stop.abort();
  const events = await collect(
    [{ doc, column: 0, rule: "Vigencia" }],
    stop.signal,
  );
  expect(events.map((e) => e.type)).toEqual(["run_start", "run_done"]);
  expect(events.at(-1)).toMatchObject({ reason: "cancelled" });
});

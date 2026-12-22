// The local producer of a review run. It emits the same events a Go
// `cell_update` stream will, so the grid never knows which one it is reading.
import type { ReviewEvent, ReviewFlag } from "../../contracts";
import { evaluate, extract, type Item } from "./model";
import { flagOfRisk } from "./review-cells";
import { columnTitle } from "./review-columns";

function formatResult(text: string, rule: string) {
  const fmt = rule.split(" · ")[1];
  if (text === "Sin evidencia") return text;
  const pattern: Record<string, RegExp> = {
    Porcentaje: /[0-9.,]+\s*%/,
    Número: /[0-9.,]+/,
    Moneda: /MXN|USD|EUR|pesos|dólares/i,
    Importe: /[$€]?[0-9][0-9.,]+\s*(?:MXN|USD|EUR|pesos|dólares)?/i,
    Fecha: /\d{1,2}(?: de \w+ de |[/-]\d{1,2}[/-])\d{4}/,
  };
  if (fmt === "Lista") return "• " + text.split(";").join("\n• ");
  if (fmt === "Sí/No") return /\b(no|sin)\b/i.test(text) ? "No" : "Sí";
  if (fmt === "Etiqueta") return "Por clasificar";
  return pattern[fmt] ? text.match(pattern[fmt])?.[0] || "Sin evidencia" : text;
}

export type Analysis =
  | {
      ok: true;
      answer: string;
      flag: ReviewFlag;
      quote: string;
      reasoning: string;
    }
  | { ok: false; message: string };

export function analyze(doc: Item, rule: string): Analysis {
  if (!doc.text?.trim())
    return { ok: false, message: "El documento no tiene texto legible." };
  const quote = extract(doc.text, rule);
  const answer = formatResult(quote, rule);
  const title = columnTitle(rule);
  return {
    ok: true,
    answer,
    flag: flagOfRisk(evaluate(rule, answer)),
    quote,
    reasoning:
      quote === "Sin evidencia"
        ? "No se encontró texto relacionado con «" + title + "»."
        : "Se localizó la cláusula de «" +
          title +
          "» y se evaluó con el criterio de la columna.",
  };
}

export type Plan = {
  runId: string;
  cells: { doc: Item; column: number; rule: string }[];
};
const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", done);
      resolve();
    }, ms);
    signal.addEventListener("abort", done, { once: true });
  });

/** Cells start `stagger` ms apart and each takes `duration` ms, so they overlap. */
export async function* runReview(
  { runId, cells }: Plan,
  signal: AbortSignal,
  { stagger = 80, duration = 300 } = {},
): AsyncGenerator<ReviewEvent> {
  let seq = 0;
  const emit = (body: Record<string, unknown>) =>
    ({ seq: ++seq, runId, ...body }) as ReviewEvent;
  yield emit({
    type: "run_start",
    cells: cells.map(({ doc, column }) => ({ docId: doc.id, column })),
  });
  const timeline = cells
    .flatMap(({ doc, column, rule }, k) => {
      const at = { docId: doc.id, column, type: "cell_update" };
      const result = analyze(doc, rule);
      return [
        { at: k * stagger, body: { ...at, status: "generating" } },
        {
          at: k * stagger + duration,
          body: result.ok
            ? {
                ...at,
                status: "done",
                answer: result.answer,
                flag: result.flag,
                quote: result.quote,
                reasoning: result.reasoning,
              }
            : { ...at, status: "error", message: result.message },
        },
      ];
    })
    .sort((a, b) => a.at - b.at);
  const began = performance.now();
  for (const { at, body } of timeline) {
    await sleep(Math.max(0, at - (performance.now() - began)), signal);
    if (signal.aborted) break;
    yield emit(body);
  }
  yield emit({
    type: "run_done",
    reason: signal.aborted ? "cancelled" : "complete",
  });
}

import { shortDate } from "./cards";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { newTurn, reduceTurn } from "../overview/agent-turn";
import { demos } from "./demo";
import { TurnView } from "./thread";

const html = (name: keyof typeof demos) =>
  renderToStaticMarkup(
    <TurnView turn={demos[name].events.reduce(reduceTurn, newTurn())} />,
  );
/** What a person reads: text and the names of controls. */
const words = (markup: string) =>
  markup
    .replace(/<[^>]*(?:aria-label|title|placeholder)="([^"]*)"[^>]*>/g, " $1 ")
    .replace(/<[^>]+>/g, " ");

test("a running turn says what it does, its time and what it could not read", () => {
  const out = html("trabajando");
  expect(out).toContain("Leyendo 6 documentos");
  expect(out).toContain("18 s");
  expect(out).toContain("Lectura de documentos");
  expect(out).toContain("Leído 64 %");
  expect(out).toContain("No se pudo leer");
  expect(out).toContain("En cola: Póliza de fianza.pdf");
});

test("a finished answer keeps the order: points, receipt, law", () => {
  const out = words(html("fuentes"));
  const at = [
    "Leyó 5 documentos",
    "Puntos a verificar",
    "Fallidos",
    "Derecho aplicado",
  ].map((w) => out.indexOf(w));
  expect(at.every((x) => x >= 0)).toBe(true);
  expect(at).toEqual([...at].sort((a, b) => a - b));
});

test("each state of the design is drawn", () => {
  expect(html("pregunta")).toContain("¿Contra qué versión comparo?");
  expect(html("pregunta")).toContain("Esperando tu respuesta");
  expect(html("confirmacion")).toContain("Antes de que salga");
  expect(html("confirmacion")).toContain("Esperando tu confirmación");
  expect(html("hecho")).toContain("3 plazos creados en la Agenda");
  expect(html("aprobacion")).toContain("Pedir aprobación");
  expect(html("aprobacion")).not.toContain("Confirmar envío");
  expect(html("esperando")).toContain("Retirar solicitud");
  expect(html("cobertura")).toContain("Pedir cobertura");
  expect(html("interrumpida")).toContain("La respuesta se interrumpió");
  expect(html("noEncontrado")).toContain("cesión de derechos");
  expect(html("largo")).toContain("23 de 38 leídos");
  expect(html("pausado")).toContain("No se reanuda solo");
  expect(html("pausado")).toContain("Reanudar");
});

test("a turn that found nothing to hand over offers no copy or export", () => {
  for (const name of ["noEncontrado", "fuera"] as const)
    expect(
      renderToStaticMarkup(
        <TurnView
          turn={demos[name].events.reduce(reduceTurn, newTurn())}
          actions={<button>Exportar</button>}
        />,
      ),
      name,
    ).not.toContain("Exportar");
});

test("no screen names a model, a provider, tokens or credits", () => {
  const forbidden =
    /(?<![\p{L}])(modelo|tokens?|cr[eé]ditos?|IA|prompt|asiento|GPT|Claude|OpenAI|Anthropic|Gemini)(?![\p{L}])/iu;
  for (const name of Object.keys(demos) as (keyof typeof demos)[])
    expect(words(html(name)), name).not.toMatch(forbidden);
});

test("text from events is drawn as text, never as markup", () => {
  const turn = reduceTurn(newTurn(), {
    seq: 1,
    turnId: "t",
    type: "no_coverage",
    jurisdiction: "<img src=x onerror=alert(1)>",
    detail: "x",
  });
  expect(renderToStaticMarkup(<TurnView turn={turn} />)).not.toContain("<img");
});

test("a date a person cleared reads as a dash instead of breaking the card", () => {
  expect(shortDate("2027-01-12")).toMatch(/12 ene 2027/);
  for (const bad of ["", "pronto", "2027-13-40"])
    expect(shortDate(bad)).toBe("—");
});

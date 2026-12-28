import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { Chat } from "../../contracts";
import { Composer } from "./composer";
import { demos } from "./demo";
import { Conversations, Home } from "./list";
import { chatState, group, matches, rows, when } from "./model";

const now = new Date("2027-01-12T11:00:00").getTime();
const chat = (name: keyof typeof demos, at = now): Chat => ({
  id: name,
  kind: "chat",
  name: demos[name].title,
  matter: demos[name].matter,
  at,
  messages: [{ q: demos[name].question, a: "", events: demos[name].events }],
});
const state = (name: keyof typeof demos) => chatState(chat(name)).label;

test("a conversation says where it needs the person", () => {
  expect(state("confirmacion")).toBe("Esperando tu confirmación");
  expect(state("pregunta")).toBe("Esperando tu respuesta");
  expect(state("fuentes")).toBe("3 puntos por verificar");
  expect(state("trabajando")).toBe("Trabajando");
  expect(state("cobertura")).toBe("Sin cobertura");
  expect(state("interrumpida")).toBe("Se interrumpió");
  expect(state("pausado")).toBe("En pausa");
  expect(state("noEncontrado")).toBe("Terminada");
});

test("conversations group by age and are found by title and message", () => {
  const day = 86_400_000;
  expect(group(now, now)).toBe("Hoy");
  expect(group(now - day, now)).toBe("Esta semana");
  expect(group(now - 9 * day, now)).toBe("Anteriores");
  expect(when(now - 12 * 60_000, now)).toBe("hace 12 min");
  expect(when(now - day, now)).toBe("ayer");
  expect(matches(chat("fuera"), "prescribe")).toBe(true);
  expect(matches(chat("fuera"), "herencia")).toBe(false);
  expect(matches(chat("fuera"), "errores y limites")).toBe(true);
});

const composer = (
  <Composer
    value=""
    matters={[{ id: "plaza", name: "Arrendamiento Plaza Reforma" }]}
    matter=""
    docs={[]}
    ids={[]}
  />
);

test("the composer is a labelled form with its scope in view", () => {
  const out = renderToStaticMarkup(composer);
  expect(out).toContain("<form");
  expect(out).toContain('aria-label="Consulta"');
  expect(out).toContain("Sin expediente");
  expect(out).toContain("Leyes y criterios");
  expect(out).toContain('aria-label="Enviar"');
  expect(out).toContain("disabled");
});

test("while running it offers stop, and a locked matter cannot change", () => {
  const out = renderToStaticMarkup(
    <Composer
      value=""
      running
      locked
      matters={[{ id: "plaza", name: "Arrendamiento Plaza Reforma" }]}
      matter="plaza"
      docs={[]}
      ids={[]}
    />,
  );
  expect(out).toContain('aria-label="Detener"');
  expect(out).toContain("Añade una indicación mientras trabaja…");
  expect(out).toContain("Expediente fijo: Arrendamiento Plaza Reforma");
});

test("home and conversations draw their sections", () => {
  const list = rows([chat("confirmacion")], () => "Plaza", now);
  const home = renderToStaticMarkup(
    <Home composer={composer} recent={list} background={undefined} />,
  );
  expect(home).toContain("Prueba con");
  expect(home).toContain("Continuar");
  expect(home).toContain("Ver todas");
  expect(
    renderToStaticMarkup(<Home composer={composer} recent={[]} />),
  ).not.toContain("Continuar");
  const all = renderToStaticMarkup(<Conversations rows={list} matters={[]} />);
  expect(all).toContain("Buscar en títulos y mensajes");
  expect(all).toContain("Hoy");
});

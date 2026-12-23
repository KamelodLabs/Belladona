import { getSchema } from "@tiptap/core";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { extensions } from "../overview/extensions";
import { AcceptAll, Changes } from "./changes";
import { authorMark, changes } from "./tracked";

const run = (text: string, type: string, author: string, more = {}) => ({
  type: "text",
  text,
  marks: [
    { type, attrs: { author, at: Date.UTC(2027, 0, 12, 16, 30), ...more } },
  ],
});
const agent = {
  reason: "El playbook admite como máximo 60 días.",
  source: "Playbook Arrendamiento · §4.2",
};
const doc = getSchema(extensions).nodeFromJSON({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Aviso con " },
        run("noventa", "deletion", "Agente", agent),
        run("sesenta", "insertion", "Agente", agent),
        { type: "text", text: " días y depósito de " },
        run("dos meses", "insertion", "Contraparte"),
      ],
    },
  ],
});
const ed = { state: { doc }, isEditable: true } as never;

test("a change keeps the reason and source of its author, bounded", () => {
  expect(changes(doc)[0]).toMatchObject(agent);
  const long = getSchema(extensions).nodeFromJSON({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [run("x", "insertion", "Agente", { reason: "r".repeat(999) })],
      },
    ],
  });
  expect(changes(long)[0]!.reason).toHaveLength(300);
});

test("authors are marked by their initials", () => {
  expect(["Contraparte", "Agente", "Ana Torres"].map(authorMark)).toEqual([
    "CP",
    "Ag",
    "AT",
  ]);
});

test("each card names author and clause; the open one says why", () => {
  const out = renderToStaticMarkup(
    <Changes
      ed={ed}
      oneByOne
      decide={() => {}}
      acceptAll={() => {}}
      clause={() => "Cláusula 4"}
      name="Addendum"
      version={4}
    />,
  );
  expect(out).toContain("Agente · Cláusula 4");
  expect(out).toContain("Contraparte · Cláusula 4");
  expect(out).toContain(">Ag<");
  expect(out).toContain(">CP<");
  expect(out).toContain(agent.reason);
  expect(out).toContain(agent.source);
});

test("accepting all says what will and will not happen", () => {
  const out = renderToStaticMarkup(
    <AcceptAll
      list={changes(doc)}
      name="Addendum"
      version={4}
      accept={() => {}}
      close={() => {}}
    />,
  );
  expect(out).toContain("Aceptar los 2 cambios de Addendum");
  expect(out).toContain(
    "1 sugerencia del Agente y 1 cambio de la contraparte en una nueva versión, v5.",
  );
  expect(out).toContain("restaurar la v4 desde Versiones");
  expect(out).toContain("No se envía nada al cliente");
  expect(out).toContain("Aceptar 2 cambios");
});

test("edits without a mark can still be turned down, all together", () => {
  const props = {
    ed,
    decide: () => {},
    acceptAll: () => {},
    clause: () => "",
    name: "Addendum",
    version: 4,
  };
  const marked = renderToStaticMarkup(<Changes {...props} oneByOne={false} />);
  // No frame draws a bulk reject: unmarked edits are undone from Versiones.
  expect(marked).not.toContain("Rechazar todos");
  expect(marked).toContain("en Versiones para descartarlas");
});

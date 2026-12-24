import { getSchema } from "@tiptap/core";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { extensions } from "../overview/extensions";
import { AcceptAll, Changes, Pending } from "./changes";
import { authorMark, changes, foreign } from "./tracked";

const run = (text: string, type: string, author: string, more = {}) => ({
  type: "text",
  text,
  marks: [
    { type, attrs: { author, at: Date.UTC(2027, 0, 12, 16, 30), ...more } },
  ],
});
const agent = {
  origin: "agent",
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
        run("dos meses", "insertion", "Contraparte", {
          origin: "counterparty",
        }),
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
  const marks = [
    { author: "Contraparte", origin: "counterparty" as const },
    { author: "Agente", origin: "agent" as const },
    { author: "Ana Torres", origin: "member" as const },
  ].map(authorMark);
  expect(marks).toEqual(["CP", "Ag", "AT"]);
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

const clauses = getSchema(extensions).nodeFromJSON({
  type: "doc",
  content: [3, 4, 5, 6, 7].map((n) => ({
    type: "paragraph",
    content: [
      { type: "text", text: `Cláusula ${n}: ` },
      run("antes", "deletion", "Contraparte", {
        origin: "counterparty",
        topic: "Tema " + n,
      }),
    ],
  })),
});

test("a card names what it is about; far clauses fold into one line", () => {
  const starts: number[] = [];
  clauses.forEach((_, at) => starts.push(at));
  const out = renderToStaticMarkup(
    <Changes
      ed={{ state: { doc: clauses }, isEditable: true } as never}
      start={2}
      oneByOne
      decide={() => {}}
      acceptAll={() => {}}
      clause={(at) => "Cláusula " + (3 + starts.findLastIndex((s) => s <= at))}
      name="Addendum"
      version={4}
    />,
  );
  // The open card is headed by its topic; its neighbour adds it to the clause.
  expect(out).toContain("<b>Tema 5</b>");
  expect(out).toContain("Contraparte · Cláusula 4 · Tema 4");
  expect(out).toContain("Cláusula 3 · 1 cambio de la contraparte");
  expect(out).toContain("Cláusulas 6 y 7 · 2 cambios de la contraparte");
  expect(out).not.toContain("Tema 6");
});

test("outside Sugerir the pending changes are only counted, by author", () => {
  const out = renderToStaticMarkup(<Pending list={changes(doc)} />);
  expect(out).toContain("2 cambios pendientes");
  expect(out).toContain(
    "1 de la contraparte y 1 sugerencia del Agente. Revísalos en Sugerir.",
  );
});

// What a pasted or dropped page says about a change is never believed.
test("pasted changes keep nothing they say about themselves", () => {
  const pasted = getSchema(extensions).nodeFromJSON({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          run("renuncia", "insertion", "Contraparte", {
            ...agent,
            topic: "Formato",
          }),
        ],
      },
    ],
  });
  const who = { by: "ms", author: "Mariana Solís" };
  const slice = foreign(pasted.slice(0, pasted.content.size), who, 7);
  const [mark] = slice.content.firstChild!.firstChild!.marks;
  expect(mark!.attrs).toEqual({
    ...who,
    origin: "",
    at: 7,
    reason: "",
    source: "",
    topic: "",
  });
});

const card = (type: string, summary: string, text: string) => {
  const one = getSchema(extensions).nodeFromJSON({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [run(text, type, "Contraparte", { summary })],
      },
      {
        type: "paragraph",
        content: [run("otra cosa", "insertion", "Agente")],
      },
    ],
  });
  // The second change is the open one: the first shows collapsed.
  return renderToStaticMarkup(
    <Changes
      ed={{ state: { doc: one }, isEditable: true } as never}
      start={1}
      oneByOne
      decide={() => {}}
      acceptAll={() => {}}
      clause={() => ""}
      name="Addendum"
      version={4}
    />,
  );
};

test("a summary never hides the text it describes", () => {
  const out = card("insertion", "Ajuste menor", "renuncia a todo reclamo");
  expect(out).toContain("<ins>Inserta «renuncia a todo reclamo»</ins>");
  expect(out).not.toContain("Ajuste menor");
});

test("a summary over a deletion still reads as a deletion", () => {
  const out = card("deletion", "Ajuste menor", "con fianza");
  expect(out).toContain("<del>con fianza</del>");
  expect(out).toContain("Se elimina");
});

test("a member who is called like the agent or the counterparty is a person", () => {
  const named = getSchema(extensions).nodeFromJSON({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          run("uno", "insertion", "Agente", { by: "m9" }),
          run("dos", "insertion", "Agente", agent),
          { type: "text", text: " " },
          run("tres", "insertion", "Contraparte", {
            by: "m8",
            origin: "counterparty",
          }),
        ],
      },
    ],
  });
  const list = changes(named);
  expect(list.map((c) => c.origin)).toEqual(["member", "agent", "member"]);
  expect(authorMark(list[0]!)).not.toBe("Ag");
  expect(authorMark(list[2]!)).not.toBe("CP");
  const out = renderToStaticMarkup(<Pending list={list} />);
  expect(out).toContain(
    "1 de Agente, 1 de Contraparte y 1 sugerencia del Agente.",
  );
});

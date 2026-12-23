import { expect, test } from "vitest";
import { row, type DB } from "./model";
import { search, snippet } from "./search";

const db: DB = {
  prefs: {} as DB["prefs"],
  items: [
    row("case", "Arrendamiento Plaza Reforma", {
      id: "m1",
      folio: "2026-0148",
      at: 2,
    }),
    row("case", "Servicios Lumbre", { id: "m2", at: 1 }),
    row("doc", "Contrato.pdf", {
      id: "d1",
      matter: "m1",
      text: "Portada\fCláusula: la pena convencional equivale a tres meses.",
    }),
    row("doc", "Borrado.pdf", { id: "d2", text: "pena", trash: true }),
    row("guide", "Arrendamiento", {
      id: "g1",
      text: "Pena convencional | 2 meses",
    }),
  ],
};
const groups = (query: string) =>
  search(db, query).map((g) => [g.label, g.results.map((r) => r.label)]);

test("without words: where to go, newest first", () => {
  expect(groups("")).toEqual([
    [
      "Ir a",
      ["Arrendamiento Plaza Reforma", "Servicios Lumbre", "Contrato.pdf"],
    ],
  ]);
});

test("a passage inside a document carries its page and the match", () => {
  const [documents] = search(db, "pena conv");
  expect(documents.results).toHaveLength(1);
  expect(documents.results[0].meta).toBe("pág. 2");
  expect(documents.results[0].passage?.[1]).toBe("pena conv");
});

test("playbook rules are actions", () => {
  expect(groups("pena conv").at(-1)).toEqual([
    "Acciones",
    ["Abrir la regla «Pena convencional»"],
  ]);
});

test("trashed records are never found", () => {
  expect(groups("borrado")).toEqual([]);
});

test("accents do not matter and the passage keeps the original text", () => {
  expect(snippet("La cláusula décima", "clausula")).toEqual([
    "La ",
    "cláusula",
    " décima",
  ]);
  expect(snippet("nada", "pena")).toBeUndefined();
});

test("the phone detail of a document says its matter and version", () => {
  const found = search(db, "Contrato").flatMap((g) => g.results);
  expect(found[0].detail).toBe("Arrendamiento Plaza Reforma · v1");
});

test("the phone detail of a document uses the short matter name", () => {
  const found = search(
    {
      prefs: {},
      items: [
        {
          id: "m",
          kind: "case",
          name: "Arrendamiento Plaza Reforma",
          short: "Plaza Reforma",
          at: 1,
        },
        { id: "d", kind: "doc", name: "Addendum", matter: "m", at: 2 },
      ],
    },
    "addendum",
  );
  expect(found[0].results[0].detail).toBe("Plaza Reforma · v1");
});

test("the phone detail of a review counts its documents", () => {
  const review = row("review", "Portafolio", { id: "r1", ids: ["d1", "d2"] });
  const found = search({ ...db, items: [review] }, "Portafolio");
  expect(found[0].results[0].detail).toBe("Revisión · 2 documentos");
});

const invited: DB = {
  prefs: { guest: "m1" } as unknown as DB["prefs"],
  items: [
    ...db.items,
    row("doc", "Ajeno.pdf", { id: "d3", matter: "m2", text: "pena" }),
    row("doc", "Suelto.pdf", { id: "d4", text: "pena" }),
  ],
};

test("a guest finds documents of their matter and nothing else", () => {
  for (const query of ["", "a", "pena", "arrendamiento", "lumbre"]) {
    const found = search(invited, query).flatMap((g) => g.results);
    expect(found.map((r) => r.id).filter((id) => id !== "d1")).toEqual([]);
    for (const r of found) expect(r.href).toBe("/read/d1");
  }
  expect(search(invited, "pena")).toHaveLength(1);
});

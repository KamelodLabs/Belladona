import { describe, expect, test } from "vitest";
import { isEntity, type Document } from "../../contracts";
import { canon, NOW } from "../matters/fixtures";
import { library } from "./fixtures";
import {
  readyDetail,
  bytesSize,
  daysUntil,
  duplicateOf,
  fileKind,
  filterDocs,
  matches,
  pagesOf,
  searchPassages,
  trashRows,
  typeCounts,
  uploadProblem,
  versionRows,
  settledUpload,
} from "./model";

const items = library(canon());
const docs = items.filter((d): d is Document => d.kind === "doc" && !d.trash);
const byId = (id: string) => docs.find((d) => d.id === id)!;
const now = new Date(NOW).getTime();

describe("la lista", () => {
  test("cuenta los tipos como los dibuja el filtro y agrupa el resto", () => {
    expect(docs).toHaveLength(16);
    expect(typeCounts(docs)).toEqual([
      ["Contrato", 4],
      ["Adenda", 1],
      ["Demanda", 2],
      ["Contestación", 1],
      ["Resolución", 1],
      ["Carta", 1],
      ["Dictamen", 1],
      ["Otros tipos", 5],
    ]);
  });

  test("filtra por tipo, expediente, persona y fecha a la vez", () => {
    const none = { types: [], matters: [], people: [], modified: "" };
    expect(filterDocs(docs, none, now)).toHaveLength(16);
    expect(
      filterDocs(docs, { ...none, types: ["Otros tipos"] }, now),
    ).toHaveLength(5);
    expect(filterDocs(docs, { ...none, matters: ["plaza"] }, now)).toHaveLength(
      6,
    );
    expect(
      filterDocs(docs, { ...none, modified: "Últimos 7 días" }, now).every(
        (d) => now - d.at <= 7 * 86_400_000,
      ),
    ).toBe(true);
  });

  test("las versiones recientes van de la actual hacia atrás", () => {
    expect(versionRows(byId("addendum")).map((r) => r.number)).toEqual([
      4, 3, 2,
    ]);
    expect(versionRows(byId("addendum"))[0]).toMatchObject({
      current: true,
      note: "Recibida de Inmobiliaria Reforma 222 · subida por Mariana Solís",
    });
  });
});

describe("búsqueda por contenido", () => {
  test("da los pasajes con cláusula y página, ordenados por aciertos", () => {
    const found = searchPassages(docs, "pena convencional");
    expect(found.total).toBe(9);
    expect(found.groups.map((g) => [g.doc.id, g.passages.length])).toEqual([
      ["contrato", 4],
      ["addendum", 3],
      ["carta", 2],
    ]);
    expect(found.groups[0]!.passages[0]).toMatchObject({
      before: "…el ARRENDATARIO pagará como ",
      hit: "pena convencional",
      after: " el equivalente a tres meses de renta vigente…",
      place: "Cláusula Décima Segunda · pág. 7",
    });
  });

  test("ignora acentos y mayúsculas, y una consulta vacía no halla nada", () => {
    expect(matches("Adenda Índice", "indice")).toBe(true);
    expect(searchPassages(docs, "  ").groups).toEqual([]);
  });
});

describe("subidas", () => {
  test("el tipo se comprueba contra la lista y el tamaño antes de leer", () => {
    expect(uploadProblem({ name: "a.pdf", size: 10 })).toBe("");
    expect(uploadProblem({ name: "a.exe", size: 10 })).toMatch(/no admitido/);
    expect(uploadProblem({ name: "a.pdf.exe", size: 10 })).toMatch(
      /no admitido/,
    );
    expect(uploadProblem({ name: "../a.pdf", size: 10 })).toMatch(/nombre/i);
    expect(uploadProblem({ name: "a.pdf", size: 0 })).toMatch(/vacío/);
    expect(uploadProblem({ name: "a.pdf", size: 20_000_001 })).toMatch(/20 MB/);
    expect(fileKind("Acta.JPG")).toBe("JPG");
    expect(bytesSize(2048)).toBe("2 KB");
  });

  test("un duplicado se reconoce por nombre dentro del mismo expediente", () => {
    expect(duplicateOf(docs, "póliza de FIANZA.pdf", "plaza")?.id).toBe(
      "poliza",
    );
    expect(duplicateOf(docs, "Póliza de fianza.pdf", "nebula")).toBeUndefined();
  });
});

describe("papelera", () => {
  test("se borra a los 30 días y lo vencido ya no aparece", () => {
    const rows = trashRows(items, now, true);
    expect(rows.map((r) => r.purgeOn)).toEqual([
      "2027-02-11",
      "2027-02-07",
      "2027-01-27",
      "2027-01-18",
    ]);
    expect(daysUntil(rows[3]!.purgeOn, now)).toBe(6);
    expect(trashRows(items, now + 7 * 86_400_000, true)).toHaveLength(3);
  });

  test("solo un administrador puede borrar antes", () => {
    expect(trashRows(items, now, false).every((r) => !r.canPurge)).toBe(true);
  });
});

describe("páginas", () => {
  test("un documento sin páginas declaradas es una sola página de su texto", () => {
    const doc: Document = {
      id: "x",
      kind: "doc",
      name: "x.txt",
      at: 1,
      text: "Uno\nDos",
    };
    expect(pagesOf(doc)).toEqual([
      { page: 1, blocks: [{ text: "Uno" }, { text: "Dos" }] },
    ]);
  });
});

describe("lo que llega guardado", () => {
  const doc = { id: "d", kind: "doc", name: "a.pdf", at: 1 };

  test("los documentos de ejemplo cumplen el contrato", () => {
    for (const item of items) expect(isEntity(item), item.id).toBe(true);
  });

  test.each([
    { sheets: [{ page: 1, blocks: [{ text: "x", html: "<b>" }] }] },
    { sheets: [{ page: "1", blocks: [] }] },
    { redline: [{ title: "t", parts: [{ ins: 1 }] }] },
    { facts: [{ label: "a", value: "b", extra: true }] },
    { deleted: { by: "x" } },
    { stage: "published" },
  ])("rechaza %o", (extra) => {
    expect(isEntity({ ...doc, ...extra })).toBe(false);
  });
});

test("una extracción incompleta se dice al terminar de subir", () => {
  expect(readyDetail("PDF con texto")).toBe("Listo");
  expect(readyDetail("PDF con texto parcial")).toBe(
    "Listo · PDF con texto parcial",
  );
  expect(readyDetail("Primeras 120 páginas")).toBe(
    "Listo · Primeras 120 páginas",
  );
  expect(readyDetail(undefined)).toBe("Listo");
});

test("at the weekly limit a stored upload says it waits in the queue", () => {
  const saved = { text: "contenido", format: "PDF" };
  expect(settledUpload(saved, true)).toEqual({
    state: "queued",
    detail: "En cola de procesamiento",
  });
  expect(settledUpload(saved, false).state).toBe("ready");
  // A scan without text is said first: waiting would not fix it.
  expect(settledUpload({ text: " " }, true).state).toBe("failed");
});

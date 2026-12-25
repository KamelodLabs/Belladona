// The rules of a table review. Every check here runs on the client and the
// server must repeat it: the server decides who verified what.
import { zipSync, strToU8, type ZipOptions } from "fflate";
import type {
  Document,
  HumanState,
  ReviewCell,
  ReviewColumn,
  StoredCitation,
  TableReview,
} from "../../contracts";
import { passageFound, versionOf } from "../overview/citations";
import { review as decide, unverified } from "../verification/rules";

type GetDoc = (id: string) => Document | undefined;
type Actor = Parameters<typeof decide>[2];
export type Exclusion =
  "needs_review" | "no_source" | "check_not_passed" | "stale";

export const columnOf = (t: TableReview, id: string) =>
  t.columns.find((c) => c.id === id);
export const cellAt = (t: TableReview, docId: string, columnId: string) =>
  t.cells.find((c) => c.docId === docId && c.columnId === columnId);
export const cellKey = (c: { docId: string; columnId: string }) =>
  c.docId + ":" + c.columnId;

export const isStale = (t: TableReview, cell: ReviewCell) =>
  cell.run.state !== "not_run" &&
  cell.run.state !== "running" &&
  cell.revision < (columnOf(t, cell.columnId)?.revision ?? Infinity);

export const citationsOf = (t: TableReview, cell: ReviewCell) =>
  cell.run.state === "answered"
    ? cell.run.citationIds.map((id) => t.citations.find((c) => c.id === id))
    : [];

/** The quote is in the stored text of the document of this very cell. */
function located(c: StoredCitation, docId: string, get: GetDoc) {
  if (c.source.type !== "document" || c.source.docId !== docId) return false;
  const doc = get(docId);
  return (
    !!doc && !doc.trash && passageFound(c, versionOf(doc, c.source.version))
  );
}

/**
 * Why a person may not verify the cell, or `undefined` when they may. A failed
 * check needs a note, which the verification rules enforce.
 */
export function cellGate(
  t: TableReview,
  cell: ReviewCell,
  get: GetDoc,
  note?: string,
): Exclusion | "unanswered" | "locked" | undefined {
  if (cell.locked) return "locked";
  if (cell.run.state === "not_found") return "no_source";
  if (cell.run.state !== "answered") return "unanswered";
  if (isStale(t, cell)) return "stale";
  const citations = citationsOf(t, cell);
  if (!citations.length) return "no_source";
  // The checks of an edited answer must be run again on the new text.
  if (
    cell.edited &&
    citations.some((c) => c?.checks.support.result !== "passed")
  )
    return "check_not_passed";
  for (const c of citations) {
    if (!c || !located(c, cell.docId, get)) return "no_source";
    const anyone = { type: "member", id: "gate" } as const;
    if (!decide(c, "verified", anyone, 0, note, true))
      return "check_not_passed";
  }
}

/** Every automatic check passed; `Vigencia` does not apply to a document. */
const passed = ({ checks, source }: StoredCitation) =>
  [checks.origin, checks.verbatim, checks.support].every(
    (c) => c.result === "passed",
  ) &&
  (checks.currency.result === "passed" ||
    (source.type === "document" && checks.currency.result === "not_checked"));

/** The cell with the person's state, or `undefined` when it is not allowed. */
export function setHuman(
  t: TableReview,
  cell: ReviewCell,
  state: HumanState["state"],
  actor: Actor,
  get: GetDoc,
  at: number,
  note?: string,
  detail?: string,
): ReviewCell | undefined {
  if (actor.type !== "member" || cell.locked) return;
  if (cell.run.state === "not_run" || cell.run.state === "running") return;
  if (state === "verified" && cellGate(t, cell, get, note)) return;
  if (state === "unverified") return { ...cell, human: unverified };
  return {
    ...cell,
    human: { state, by: actor.id, at, ...(note && { note }) },
    history: [
      ...cell.history,
      {
        change: state,
        by: actor.id,
        at,
        ...((note || detail) && { detail: note || detail }),
      },
    ],
  };
}

/**
 * Readers and externals only look. Every client gate here and in the screens is
 * a courtesy: the server repeats it.
 */
export const canEdit = (role?: string, external?: string) =>
  role !== "Lector" && external !== "Sí";

/**
 * The table with a person’s answer in the cell, or `undefined` when it may not
 * change. The support checked for the old text does not carry over.
 */
export function editAnswer(
  t: TableReview,
  cell: ReviewCell,
  text: string,
  by: string,
  at: number,
  allowed: boolean,
): TableReview | undefined {
  if (!allowed || cell.locked) return;
  const stale = citationsOf(t, cell).flatMap((c) =>
    c
      ? [
          {
            ...c,
            id: `${c.id}-edit-${at}`,
            checks: {
              ...c.checks,
              support: { result: "not_checked" as const },
            },
          },
        ]
      : [],
  );
  const next: ReviewCell = {
    ...cell,
    edited: { by, at },
    human: unverified,
    run: {
      state: "answered",
      text,
      answer: { type: "text", value: text },
      citationIds: stale.map((c) => c.id),
    },
    history: [...cell.history, { change: "edited", by, at }],
  };
  return {
    ...t,
    citations: [...t.citations, ...stale],
    cells: t.cells.map((c) => (cellKey(c) === cellKey(cell) ? next : c)),
  };
}

export type BulkPreview = {
  eligible: ReviewCell[];
  documents: number;
  unverified: number;
  excluded: { docId: string; columnId: string; reason: Exclusion }[];
};

/** What `Verificar` would do to the selected rows. Verified cells are done. */
export function bulkPreview(
  t: TableReview,
  docIds: string[],
  get: GetDoc,
): BulkPreview {
  const eligible: ReviewCell[] = [];
  const excluded: BulkPreview["excluded"] = [];
  let count = 0;
  for (const cell of t.cells) {
    if (!docIds.includes(cell.docId)) continue;
    const column = columnOf(t, cell.columnId);
    if (!column || column.hidden) continue;
    const { state } = cell.human;
    const answered =
      cell.run.state === "answered" || cell.run.state === "not_found";
    if (!answered || state === "verified" || cell.locked) continue;
    if (state === "unverified") count++;
    const gate = cellGate(t, cell, get);
    const reason: Exclusion | undefined =
      state !== "unverified"
        ? "needs_review"
        : gate === "stale" || gate === "no_source"
          ? gate
          : gate ||
              cell.edited ||
              !citationsOf(t, cell).every((c) => passed(c!))
            ? "check_not_passed"
            : undefined;
    if (reason)
      excluded.push({ docId: cell.docId, columnId: cell.columnId, reason });
    else eligible.push(cell);
  }
  return {
    eligible,
    excluded,
    unverified: count,
    documents: new Set(eligible.map((c) => c.docId)).size,
  };
}

/** Gates every cell again, writes one history entry each, reports the rest. */
export function bulkVerify(
  t: TableReview,
  docIds: string[],
  actor: Actor,
  get: GetDoc,
  at: number,
) {
  const preview = bulkPreview(t, docIds, get);
  const refused = [...preview.excluded];
  const done = new Map<string, ReviewCell>();
  for (const cell of preview.eligible) {
    const next = setHuman(
      t,
      cell,
      "verified",
      actor,
      get,
      at,
      undefined,
      "Verificada en grupo",
    );
    if (next) done.set(cellKey(cell), next);
    else
      refused.push({
        docId: cell.docId,
        columnId: cell.columnId,
        reason: "no_source",
      });
  }
  return {
    verified: done.size,
    refused,
    review: { ...t, cells: t.cells.map((c) => done.get(cellKey(c)) ?? c) },
  };
}

export type Highlight =
  | HumanState["state"]
  | "not_found"
  | "complies"
  | "deviation"
  | "unacceptable"
  | "missing_data"
  | `column:${string}`;

/** One column, one answer: what `Filtrar` in the column menu lights. */
export const columnFilter = (columnId: string, text: string): Highlight =>
  `column:${JSON.stringify([columnId, text])}`;

/** `Ordenar A → Z`: by the typed value, so `1 feb` comes before `12 ene`. */
export function sortedDocuments(t: TableReview, columnId: string) {
  const value = (docId: string) => {
    const run = cellAt(t, docId, columnId)?.run;
    if (run?.state !== "answered") return undefined;
    // A verdict or a yes/no reads as its words; dates are ISO text already.
    return run.answer.type === "verdict" || run.answer.type === "yes_no"
      ? run.text
      : run.answer.value;
  };
  return t.documentIds.toSorted((a, b) => {
    const [x, y] = [value(a), value(b)];
    if (x === undefined || y === undefined)
      return Number(x === undefined) - Number(y === undefined);
    return typeof x === "number" && typeof y === "number"
      ? x - y
      : String(x).localeCompare(String(y), "es", { numeric: true });
  });
}

/** The distinct answers of one column, with how many rows gave each. */
export function columnValues(t: TableReview, columnId: string) {
  const counts = new Map<string, number>();
  for (const cell of t.cells)
    if (cell.columnId === columnId) {
      const text = answerText(t, cell);
      counts.set(text, (counts.get(text) ?? 0) + 1);
    }
  return [...counts];
}

const settled = (c: ReviewCell) =>
  c.run.state === "answered" || c.run.state === "not_found";

export const highlight = (t: TableReview, by: Highlight) =>
  t.cells.filter((c) => {
    if (by.startsWith("column:")) {
      const [columnId, text] = JSON.parse(by.slice(7)) as [string, string];
      return c.columnId === columnId && answerText(t, c) === text;
    }
    if (by === "not_found") return c.run.state === "not_found";
    if (by === "unverified" || by === "verified")
      return settled(c) && c.human.state === by;
    if (by === "needs_review" || by === "problem") return c.human.state === by;
    return (
      c.run.state === "answered" &&
      c.run.answer.type === "verdict" &&
      c.run.answer.value === by
    );
  });

/** `No encontrado`, `Falló` and `No revisado` are never counted together. */
export const counters = (t: TableReview) => ({
  unverified: highlight(t, "unverified").length,
  verified: highlight(t, "verified").length,
  needs_review: highlight(t, "needs_review").length,
  problem: highlight(t, "problem").length,
  not_found: highlight(t, "not_found").length,
  failed: t.cells.filter((c) => c.run.state === "failed").length,
  not_run: t.cells.filter((c) => c.run.state === "not_run").length,
  deviation: highlight(t, "deviation").length,
});

/**
 * A new question makes the cells of the column stale. Verified ones return to
 * `Sin verificar`; a manual answer is kept and only marked.
 */
export function withInstruction(
  t: TableReview,
  columnId: string,
  patch: Partial<Pick<ReviewColumn, "name" | "instruction" | "type">>,
  at: number,
): TableReview {
  const old = columnOf(t, columnId)!;
  const changed =
    (patch.instruction !== undefined &&
      patch.instruction !== old.instruction) ||
    (patch.type !== undefined && patch.type !== old.type);
  return {
    ...t,
    columns: t.columns.map((c) =>
      c.id !== columnId
        ? c
        : {
            ...c,
            ...patch,
            ...(changed && { revision: c.revision + 1, changedAt: at }),
          },
    ),
    cells: t.cells.map((c) =>
      changed &&
      c.columnId === columnId &&
      !c.locked &&
      c.human.state === "verified"
        ? { ...c, human: unverified }
        : c,
    ),
  };
}

export const stateName = {
  unverified: "Sin verificar",
  verified: "Verificada",
  needs_review: "Por revisar",
  problem: "Problema",
} as const;

export const answerText = (t: TableReview, cell: ReviewCell) => {
  const { run } = cell;
  if (run.state === "answered") return run.text;
  if (run.state === "not_found") return "No encontrado";
  if (run.state === "failed") return "Falló: " + run.reason;
  return "No revisado";
};

/** A spreadsheet must never run what a document says. */
export const safe = (s: string) => (/^[=+@\-\t\r]/.test(s) ? "'" + s : s);

/** One row per document: each answer with its state and its quotes. */
export function exportRows(t: TableReview, get: GetDoc): string[][] {
  const columns = t.columns.filter((c) => !c.hidden);
  const head = [
    "Documento",
    ...columns.flatMap((c) => [
      c.name,
      c.name + " · estado",
      c.name + " · cita",
    ]),
  ];
  const rows = t.documentIds.map((docId) => [
    get(docId)?.name ?? "Documento eliminado",
    ...columns.flatMap((column) => {
      const cell = cellAt(t, docId, column.id);
      if (!cell) return ["No revisado", "", ""];
      return [
        answerText(t, cell),
        settled(cell)
          ? (isStale(t, cell) ? "Desactualizada · " : "") +
            stateName[cell.human.state]
          : "",
        citationsOf(t, cell)
          .map((c) => c?.quote ?? "")
          .join(" | "),
      ];
    }),
  ]);
  return [head, ...rows].map((row) => row.map(safe));
}

const xml = (s: string) =>
  s
    // Characters XML 1.0 cannot carry.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** A one-sheet XLSX of inline strings: no cell is ever a formula. */
export function xlsx(rows: string[][], options?: ZipOptions) {
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns = "http://schemas.openxmlformats.org/";
  const main = ns + "spreadsheetml/2006/main";
  const rel = ns + "officeDocument/2006/relationships";
  const sheet = rows
    .map(
      (r) =>
        "<row>" +
        r
          .map(
            (v) =>
              `<c t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`,
          )
          .join("") +
        "</row>",
    )
    .join("");
  const part = (s: string) => strToU8(head + s);
  return zipSync(
    {
      "[Content_Types].xml": part(
        `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
      ),
      "_rels/.rels": part(
        `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ),
      "xl/workbook.xml": part(
        `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Revisión" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
      "xl/_rels/workbook.xml.rels": part(
        `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
      ),
      "xl/worksheets/sheet1.xml": part(
        `<worksheet xmlns="${main}"><sheetData>${sheet}</sheetData></worksheet>`,
      ),
    },
    options,
  );
}

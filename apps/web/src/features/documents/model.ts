/** What the library and the reader know, without the interface. */
import type {
  Citation,
  Document,
  Entity,
  Matter,
  Sheet,
} from "../../contracts";

export const fold = (s = "") =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const matches = (text: string, query: string) =>
  fold(text).includes(fold(query.trim()));

export const fileKind = (name: string) =>
  /\.([a-z0-9]{2,5})$/i.exec(name)?.[1]!.toUpperCase() ?? "DOC";
export const bytesSize = (bytes: number) => Math.ceil(bytes / 1024) + " KB";

export const versionOf = (d: Document) => (d.versions?.length ?? 0) + 1;

/** The stage of a record that predates the field. */
export const stageOf = (d: Document) =>
  d.stage ?? (d.status === "Borrador" ? "draft" : undefined);

/**
 * The current version and the two before it. The full history is in the
 * editor's versions panel.
 */
export function versionRows(d: Document, max = 3) {
  const past = d.versions ?? [];
  const current = {
    number: versionOf(d),
    current: true,
    note: d.origin ?? "Versión guardada",
    who: d.owner ?? "",
    at: d.at,
  };
  return [
    current,
    ...past
      .map((v, i) => ({
        number: i + 1,
        current: false,
        note: v.origin ?? v.label ?? "Versión guardada",
        who: v.author ?? "",
        at: v.at,
      }))
      .reverse(),
  ].slice(0, max);
}

// ponytail: the types the filter names; the rest are grouped. The server owns
// the firm's catalogue later.
const named = [
  "Contrato",
  "Adenda",
  "Demanda",
  "Contestación",
  "Resolución",
  "Carta",
  "Dictamen",
];
export const otherTypes = "Otros tipos";
const typeGroup = (d: Document) =>
  d.docType && named.includes(d.docType) ? d.docType : otherTypes;

export function typeCounts(docs: Document[]): [string, number][] {
  return [...named, otherTypes]
    .map((name): [string, number] => [
      name,
      docs.filter((d) => typeGroup(d) === name).length,
    ])
    .filter(([, n]) => n);
}

export const modifiedOptions = [
  "Hoy",
  "Últimos 7 días",
  "Últimos 30 días",
  "Este año",
];
export type Filters = {
  types: string[];
  matters: string[];
  people: string[];
  modified: string;
};
function since(option: string, now: number) {
  const day = new Date(now);
  if (option === "Este año") return new Date(day.getFullYear(), 0, 1).getTime();
  if (option === "Hoy") return day.setHours(0, 0, 0, 0);
  if (option === "Últimos 7 días") return now - 7 * 86_400_000;
  if (option === "Últimos 30 días") return now - 30 * 86_400_000;
  return -Infinity;
}
export function filterDocs(docs: Document[], f: Filters, now: number) {
  const from = since(f.modified, now);
  return docs.filter(
    (d) =>
      (!f.types.length || f.types.includes(typeGroup(d))) &&
      (!f.matters.length || f.matters.includes(d.matter ?? "")) &&
      (!f.people.length || f.people.includes(d.owner ?? "")) &&
      d.at >= from,
  );
}

/** Pages by paragraph; a record without them is one page of its text. */
export function pagesOf(d: Document): Sheet[] {
  if (d.sheets?.length) return d.sheets;
  const blocks = (d.text ?? "")
    .split("\n")
    .filter((line) => line.trim())
    .map((text) => ({ text }));
  return blocks.length ? [{ page: 1, blocks }] : [];
}

export type Passage = {
  page: number;
  before: string;
  hit: string;
  after: string;
  place: string;
};

/** The words around a hit, cut at the clause punctuation when it is close. */
function around(text: string, from: number, length: number) {
  const to = from + length;
  const head = text.slice(0, from);
  const comma = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "));
  let start = 0;
  if (head.length > 48)
    start =
      comma >= 0 && from - comma <= 40
        ? comma + 2
        : head.indexOf(" ", head.length - 32) + 1;
  const stop = /[,;]|\.(?=\s+\p{Lu}|$)/u.exec(text.slice(to + 12));
  let end = stop ? to + 12 + stop.index : text.length;
  if (end - to > 70) end = text.lastIndexOf(" ", to + 60);
  return {
    before: (start ? "…" : "") + text.slice(start, from),
    hit: text.slice(from, to),
    after: text.slice(to, end) + "…",
  };
}

/** Folded text keeps the length of the original for the Latin scripts used. */
export function searchPassages(docs: Document[], query: string) {
  const q = fold(query.trim());
  const groups = !q
    ? []
    : docs
        .map((doc) => ({
          doc,
          passages: pagesOf(doc).flatMap(({ page, blocks }) =>
            blocks.flatMap(({ clause, text }, i) => {
              // The body of a clause says more than its heading.
              const at = fold(text).lastIndexOf(q);
              if (at < 0) return [];
              const where = clause ?? "Párrafo " + (i + 1);
              return [
                {
                  page,
                  ...around(text, at, q.length),
                  place: where + " · pág. " + page,
                },
              ];
            }),
          ),
        }))
        .filter((g) => g.passages.length)
        .sort((a, b) => b.passages.length - a.passages.length);
  return {
    groups,
    total: groups.reduce((n, g) => n + g.passages.length, 0),
  };
}

export const accepted = ".pdf,.docx,.jpg,.jpeg,.png,.txt,.md";
const allowed = /^(pdf|docx|jpe?g|png|txt|md)$/i;
export const maxBytes = 20_000_000;

/**
 * What keeps a file from being read, from its name and size alone. The server
 * repeats every one of these checks.
 */
export function uploadProblem({ name, size }: { name: string; size: number }) {
  if (/[\\/\u0000-\u001f]/.test(name) || !name.trim() || name.length > 200)
    return "El nombre del archivo no es válido";
  if (!allowed.test(name.split(".").pop() ?? "") || !name.includes("."))
    return "Formato no admitido. Usa PDF, DOCX, JPG, PNG, TXT o Markdown";
  if (!size) return "El archivo está vacío";
  if (size > maxBytes) return "Máximo 20 MB por archivo";
  return "";
}

const sameName = (v: string) =>
  v.trim().normalize("NFC").toLocaleLowerCase("es-MX");
export const duplicateOf = (docs: Document[], name: string, matter?: string) =>
  docs.find(
    (d) =>
      !d.trash &&
      (d.matter ?? "") === (matter ?? "") &&
      sameName(d.name) === sameName(name),
  );

export const retention = 30;
const isoDay = (at: number) => {
  const d = new Date(at);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
};
export const daysUntil = (day: string, now: number) =>
  Math.round(
    (Date.parse(day + "T12:00") - Date.parse(isoDay(now) + "T12:00")) /
      86_400_000,
  );

/**
 * The trash, newest first. What is past its day is gone: the server deletes it
 * and repeats who may delete earlier.
 */
export function trashRows(items: Entity[], now: number, admin: boolean) {
  const matters = new Map(
    items
      .filter((d): d is Matter => d.kind === "case")
      .map((m) => [m.id, m.name]),
  );
  return items
    .filter((d): d is Document => d.kind === "doc" && !!d.trash && !d.purged)
    .map((doc) => {
      const deleted = doc.deleted ?? { by: doc.owner ?? "", at: doc.at };
      const purge = new Date(deleted.at);
      purge.setDate(purge.getDate() + retention);
      return {
        doc,
        deleted,
        matter: matters.get(doc.matter ?? "") ?? "",
        versions: versionOf(doc),
        purgeOn: isoDay(purge.getTime()),
        canPurge: admin,
      };
    })
    .filter((r) => daysUntil(r.purgeOn, now) >= 0)
    .sort((a, b) => b.deleted.at - a.deleted.at);
}

/** What stays of a document deleted for good. */
export const purged = (d: Document): Document => ({
  id: d.id,
  kind: "doc",
  name: d.name,
  at: d.at,
  trash: true,
  purged: true,
  matter: d.matter,
  versions: (d.versions ?? []).map((v) => ({
    name: v.name,
    text: "",
    at: v.at,
  })),
});

/**
 * Whether the quote is where the citation says: that document, that version and
 * that page. Anything missing means it is not found. The server repeats it.
 */
export function located(doc: Document, citation: Citation) {
  const { source, quote } = citation;
  if (doc.trash || source.type !== "document" || source.docId !== doc.id)
    return false;
  if (source.version !== versionOf(doc) || !quote || !source.page) return false;
  const sheet = pagesOf(doc).find((s) => s.page === source.page);
  return !!sheet?.blocks.some((b) => b.text.includes(quote));
}

/** What a finished upload says: an incomplete extraction is never silent. */
export const readyDetail = (format?: string) =>
  format === "PDF con texto parcial" || format === "Primeras 120 páginas"
    ? "Listo · " + format
    : "Listo";

/**
 * What the tray says of a file that was stored. At the weekly limit it is kept
 * and waits to be processed; the server holds the real queue.
 */
export function settledUpload(
  saved: { text?: string; format?: string } | undefined,
  atLimit: boolean,
) {
  if (saved && !saved.text?.trim())
    return {
      state: "failed" as const,
      detail: "Escaneo sin texto: no se podrá buscar ni citar",
    };
  if (atLimit)
    return { state: "queued" as const, detail: "En cola de procesamiento" };
  return { state: "ready" as const, detail: readyDetail(saved?.format) };
}

import { active } from "../matters";
import { fold, lines, type DB, type Item, type Kind } from "./model";

export type Result = {
  id: string;
  kind: Kind;
  label: string;
  href: string;
  /** At the right of the row. */
  meta?: string;
  /** Second line of the phone search page. */
  detail?: string;
  /** Text before the match, the match, text after it. */
  passage?: [string, string, string];
};
export type Group = { label: string; results: Result[] };

/** The words around the first match of `query`, with the match apart. */
export function snippet(
  text: string,
  query: string,
): Result["passage"] | undefined {
  // Folding drops accents one for one, so positions hold in the composed form.
  const source = text.normalize("NFC");
  const at = fold(source).indexOf(fold(query));
  if (!query || at < 0) return;
  // A line or a page break ends the passage.
  const start =
    Math.max(source.lastIndexOf("\n", at), source.lastIndexOf("\f", at)) + 1;
  const end = source.indexOf("\n", at);
  const from = Math.max(start, at - 40);
  return [
    (from > start ? "…" : "") + source.slice(from, at),
    source.slice(at, at + query.length),
    source.slice(at + query.length, end < 0 ? undefined : end).slice(0, 60),
  ];
}

export function search(db: DB, typed: string): Group[] {
  const query = typed.trim();
  const key = fold(query);
  const live = active(db.items)
    .filter((d) => !d.trash)
    .toSorted((a, b) => b.at - a.at);
  // A guest finds the documents of one matter and nothing else.
  // ponytail: this gate only shapes the screen; the server's list and search
  // endpoints must enforce the matter scope themselves.
  const { guest } = db.prefs;
  const of = (kind: Kind) =>
    live.filter(
      (d) =>
        d.kind === kind && (!guest || (kind === "doc" && d.matter === guest)),
    );
  const has = (...parts: (string | undefined)[]) =>
    fold(parts.filter(Boolean).join(" ")).includes(key);
  const name = (id?: string) => live.find((d) => d.id === id)?.name;
  const short = (id?: string) =>
    live.find((d) => d.id === id)?.short ?? name(id);

  const matter = (d: Item): Result => ({
    id: d.id,
    kind: "case",
    label: d.name,
    href: "/cases/" + d.id,
    meta: "Expediente" + (d.folio ? " · " + d.folio : ""),
    detail: [d.folio, name(d.client)].filter(Boolean).join(" · "),
  });
  const version = (d: Item) =>
    d.versions?.length ? "v" + (d.versions.length + 1) : "";
  const document = (d: Item): Result => ({
    id: d.id,
    kind: "doc",
    label: d.name,
    href: (guest ? "/read/" : "/studio/") + d.id,
    meta: ["Documento", version(d)].filter(Boolean).join(" · "),
    detail: [short(d.matter), version(d) || "v1", d.status]
      .filter(Boolean)
      .join(" · "),
  });

  if (!query)
    return [
      {
        label: "Ir a",
        results: [
          ...of("case").slice(0, 2).map(matter),
          ...of("doc").slice(0, 2).map(document),
        ],
      },
    ].filter((g) => g.results.length);

  const documents = of("doc").flatMap((d): Result[] => {
    const passage = snippet(d.text || "", query);
    if (!passage && !has(d.name)) return [];
    const found = fold(d.text || "").indexOf(key);
    const pages = (d.text || "").split("\f");
    return [
      {
        ...document(d),
        passage,
        meta: passage
          ? pages.length > 1
            ? "pág. " + (d.text || "").slice(0, found).split("\f").length
            : undefined
          : document(d).meta,
      },
    ];
  });
  const matters = of("case")
    .filter((d) => has(d.name, d.folio, d.text, name(d.client)))
    .map(matter);
  const reviews = [...of("review"), ...of("guide")]
    .filter((d) => has(d.name))
    .map((d): Result => ({
      id: d.id,
      kind: d.kind,
      label: d.name,
      href: d.kind === "guide" ? "/firm/playbooks/" + d.id : "/reviews/" + d.id,
      meta: d.kind === "guide" ? "Playbook" : "Revisión",
      detail:
        d.kind === "guide"
          ? "Playbook"
          : "Revisión" + (d.ids?.length ? ` · ${d.ids.length} documentos` : ""),
    }));
  const rules = of("guide").flatMap((d) =>
    lines(d.text)
      .map((line) => line.split("|")[0].trim())
      .filter((rule) => has(rule))
      .map((rule): Result => ({
        id: d.id + rule,
        kind: "guide",
        label: `Abrir la regla «${rule}»`,
        href: "/firm/playbooks/" + d.id,
        meta: "Playbook " + d.name,
      })),
  );
  return [
    { label: "Documentos", results: documents.slice(0, 5) },
    { label: "Expedientes", results: matters.slice(0, 5) },
    { label: "Revisiones y playbooks", results: reviews.slice(0, 5) },
    { label: "Acciones", results: rules.slice(0, 3) },
  ].filter((g) => g.results.length);
}

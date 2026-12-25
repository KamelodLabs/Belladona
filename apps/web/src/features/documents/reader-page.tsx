/** One document at the cited page, with the citations of the answer. */
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleX,
  Copy,
  Search,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Document, StoredCitation } from "../../contracts";
import { Button, IconButton, StatusChip, Tag } from "@/shared/ui";
import {
  checkRows,
  HumanChip,
  VerifyButton,
  type Reviewer,
} from "../verification";
import { fileKind, located, pagesOf, versionOf } from "./model";

export type ReaderProps = {
  doc: Document;
  /** The citations of one answer that point into this document. */
  citations: StoredCitation[];
  /** The citation on screen; absent when the document was just opened. */
  index?: number;
  /** Page shown when no citation says one. */
  page?: number;
  /** Words to mark on that page when a link, not a citation, brought here. */
  passage?: string;
  reviewer?: Reviewer;
  on: {
    back: () => void;
    go: (index: number) => void;
    copy: (text: string) => void;
    report: (citation: StoredCitation) => void;
    searchAll: (quote: string) => void;
  };
};

const icons = {
  passed: Check,
  partial: CircleAlert,
  failed: CircleX,
  not_checked: CircleDashed,
};
const chips = {
  unverified: "unverified",
  verified: "verified",
  needs_review: "review",
  problem: "issue",
} as const;

const clauseOf = (c: StoredCitation) =>
  c.source.type === "document" ? c.source.clause : undefined;
const pageOf = (c?: StoredCitation) =>
  c?.source.type === "document" ? c.source.page : undefined;

export function ReaderPage({
  doc,
  citations,
  index,
  page,
  passage = "",
  reviewer,
  on,
}: ReaderProps) {
  const citation = index === undefined ? undefined : citations[index];
  const gone = !!(doc.trash || doc.purged);
  const found = !!citation && located(doc, citation);
  const sheets = gone ? [] : pagesOf(doc);
  const wanted = pageOf(citation) ?? page;
  const [turned, turn] = useState<number>();
  const sheet = sheets.find((s) => s.page === (turned ?? wanted)) ?? sheets[0];
  const marked = citation ? (found ? citation.quote! : "") : passage;
  const quote = sheet?.page === wanted ? marked : "";
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const mark = root.current?.querySelector("mark");
    if (!mark) return;
    mark.scrollIntoView({ block: "nearest" });
    mark.focus({ preventScroll: true });
  }, [quote, sheet?.page]);
  const english = doc.language?.startsWith("en");
  // The outline entry of the cited clause.
  const active = doc.outline?.find(
    (o) => o.page === sheet?.page && matchesClause(o.label, citation),
  );
  const copy = () =>
    citation &&
    on.copy(
      "«" +
        citation.quote +
        "» (" +
        doc.name +
        ", " +
        clauseOf(citation) +
        ", pág. " +
        pageOf(citation) +
        ")",
    );
  const rows = citation
    ? checkRows(citation.checks).filter(
        (r) => r.key !== "currency" || r.result !== "passed",
      )
    : [];
  const allPassed = rows.every((r) => r.result === "passed");
  return (
    <section className="dc-reader" ref={root} aria-label={doc.name}>
      <header>
        <div>
          <Button variant="ghost" icon={ArrowLeft} onClick={on.back}>
            {citation ? "Volver a la respuesta" : "Volver a Documentos"}
          </Button>
          <Tag>{fileKind(doc.name)}</Tag>
          <h2>{doc.name}</h2>
          <span>v{versionOf(doc)}</span>
          {citation && (
            <nav aria-label="Citas de la respuesta">
              <IconButton
                label="Cita anterior"
                icon={ChevronLeft}
                size="compact"
                disabled={!index}
                onClick={() => on.go(index! - 1)}
              />
              <b>
                Cita {index! + 1} de {citations.length}
              </b>
              <IconButton
                label="Cita siguiente"
                icon={ChevronRight}
                size="compact"
                disabled={index === citations.length - 1}
                onClick={() => on.go(index! + 1)}
              />
            </nav>
          )}
        </div>
        {citation && (
          <div>
            <HumanChip found={found} citation={citation} reviewer={reviewer} />
            <span>
              {clauseOf(citation)}, pág. {pageOf(citation)}
            </span>
            <Button variant="ghost" icon={Copy} onClick={copy}>
              Copiar cita con referencia
            </Button>
            {reviewer?.onReview && !gone && (
              <span>
                <Button onClick={() => on.report(citation)}>
                  Reportar problema
                </Button>
                {found ? (
                  <VerifyButton
                    found={found}
                    citation={citation}
                    reviewer={reviewer}
                    variant="primary"
                  />
                ) : (
                  // Drawn in the frame, but what was not found cannot be verified.
                  <Button variant="primary" icon={Check} disabled>
                    Marcar verificada
                  </Button>
                )}
              </span>
            )}
          </div>
        )}
      </header>
      <div
        className="dc-columns"
        data-missing={citation && !found ? "" : undefined}
      >
        {citation && !found ? (
          <aside className="dc-quoted">
            <h3>Texto citado en la respuesta</h3>
            <blockquote lang={citation.language}>«{citation.quote}»</blockquote>
            <p>
              Compáralo con la página. Puede tratarse de otra versión, de otra
              página o de un texto que el documento no contiene.
            </p>
            {!gone && citation.quote && (
              <Button
                icon={Search}
                onClick={() => on.searchAll(citation.quote!)}
              >
                Buscar en todo el documento
              </Button>
            )}
          </aside>
        ) : (
          <nav
            className="dc-outline"
            aria-label={english ? "Clauses" : "Cláusulas"}
          >
            <h3>{english ? "Clauses" : "Cláusulas"}</h3>
            {(gone ? [] : (doc.outline ?? [])).map((o) => (
              <button
                key={o.label}
                type="button"
                aria-current={o === active || undefined}
                disabled={!sheets.some((s) => s.page === o.page)}
                onClick={() => turn(o.page)}
              >
                <span>{o.label}</span>
                <small>{o.page}</small>
              </button>
            ))}
          </nav>
        )}
        <div className="dc-scroll">
          {citation && !found && !gone && (
            <p className="dc-missing" role="status">
              <CircleAlert aria-hidden="true" />
              No localizamos el texto exacto de la cita en esta página
            </p>
          )}
          {gone ? (
            <p className="dc-missing" role="status">
              <CircleAlert aria-hidden="true" />
              Este documento ya no está disponible. La referencia se conserva,
              sin el texto.
            </p>
          ) : (
            <article
              className="dc-sheet"
              data-theme="light"
              lang={doc.language}
            >
              {sheet ? (
                <>
                  <small>
                    Página {sheet.page} de {doc.pageCount ?? sheets.length}
                  </small>
                  {sheet.blocks.map((b, i) => (
                    <Block key={i} text={b.text} quote={quote} />
                  ))}
                </>
              ) : (
                <p>Sin texto disponible.</p>
              )}
            </article>
          )}
        </div>
        <aside className="dc-cites">
          {citation && (
            <>
              <h3>Cita {index! + 1} · comprobaciones automáticas</h3>
              <ul className="dc-checks" data-passed={allPassed || undefined}>
                {rows.map((r) => {
                  const Icon =
                    allPassed && r.result === "passed"
                      ? CircleCheck
                      : icons[r.result];
                  return (
                    <li key={r.key} data-result={r.result}>
                      <Icon aria-hidden="true" />
                      <span>{r.name}</span>
                      <b>
                        {r.value}
                        {r.key === "verbatim" &&
                          r.result === "passed" &&
                          citation.translation &&
                          " con el texto original"}
                      </b>
                    </li>
                  );
                })}
              </ul>
              <p>Estado (lo marca una persona)</p>
              <StatusChip status={chips[citation.human.state]} />
            </>
          )}
          {citation?.translation ? (
            <div className="dc-translation">
              <h3>En la respuesta (español)</h3>
              <p>{citation.claim}</p>
              <div>
                <b>
                  Traducción automática: la cita verificable es el texto
                  original
                </b>
                <p lang={citation.translation.language}>
                  {citation.translation.text}
                </p>
              </div>
            </div>
          ) : (
            citations.length > 0 && (
              <div className="dc-citelist">
                <h3>Citas en este documento · {citations.length}</h3>
                <ol>
                  {citations.map((c, i) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        aria-current={i === index || undefined}
                        onClick={() => on.go(i)}
                      >
                        <i>{c.number}</i>
                        <b>
                          {clauseOf(c)} · pág. {pageOf(c)}
                        </b>
                        <span>{c.excerpt ?? c.quote}</span>
                        <StatusChip status={chips[c.human.state]} />
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )
          )}
        </aside>
      </div>
    </section>
  );
}

/** `Cláusula Décima Segunda` against `12.ª Pena convencional` or `9. Limitations`. */
function matchesClause(label: string, citation?: StoredCitation) {
  const clause = citation && clauseOf(citation);
  if (!clause) return false;
  const number = /(\d+)\.\d+/.exec(clause)?.[1] ?? ordinal(clause);
  return !!number && label.startsWith(number + ".");
}
const ones = [
  "primera",
  "segunda",
  "tercera",
  "cuarta",
  "quinta",
  "sexta",
  "séptima",
  "octava",
  "novena",
];
function ordinal(clause: string) {
  const [, first = "", second] = clause.toLowerCase().split(" ");
  const tens = { décima: 10, vigésima: 20 }[first];
  if (tens) return String(tens + (second ? ones.indexOf(second) + 1 : 0));
  const at = ones.indexOf(first);
  return at < 0 ? "" : String(at + 1);
}

/** Document text stays text: the passage is the only element added. */
function Block({ text, quote }: { text: string; quote: string }) {
  const at = quote ? text.indexOf(quote) : -1;
  if (at < 0) return <p>{text}</p>;
  return (
    <p data-cited>
      {text.slice(0, at)}
      <mark tabIndex={-1}>{quote}</mark>
      {text.slice(at + quote.length)}
    </p>
  );
}

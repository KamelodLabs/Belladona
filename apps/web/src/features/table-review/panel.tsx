// The evidence of one cell: question, answer, source, checks, state, history.
import {
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  CircleX,
  Copy,
  FileSearch,
  MessageCircle,
  Pencil,
  RefreshCw,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import type {
  Document,
  HumanState,
  ReviewCell,
  TableReview,
} from "../../contracts";
import { Button, IconButton, StatusChip, usePanelLayer } from "@/shared/ui";
import { passageFound, versionOf } from "../overview/citations";
import { MachineChecks } from "../verification/checks";
import { date, dayOf, clock } from "../matters/model";
import { citationsOf, columnOf, isStale, stateName } from "./model";

const chips = {
  unverified: "unverified",
  verified: "verified",
  needs_review: "review",
  problem: "issue",
} as const;

export const stampText = (at: number) =>
  date(dayOf(at)) + ", " + clock(at).replace(/^0/, "");

/** The paragraph that holds the quote, with the one before and after. */
export function excerpt(text: string, quote: string) {
  const parts = text.split(/\n\n+|\f/);
  const at = parts.findIndex((p) => p.includes(quote));
  return at < 0
    ? []
    : parts
        .slice(Math.max(0, at - 1), at + 2)
        .map((p) => ({ text: p, quoted: p.includes(quote) }));
}

const verbs = {
  answered: ["respondió", MessageCircle],
  edited: ["editó", Pencil],
  verified: ["verificó", CircleCheck],
  needs_review: ["marcó por revisar", CircleAlert],
  problem: ["reportó un problema", CircleX],
} as const;

export function EvidencePanel({
  table,
  cell,
  doc,
  position,
  total,
  person,
  readOnly,
  blocked,
  onStep,
  onClose,
  onState,
  onAnswer,
  onRetry,
  onOpen,
  onCopy,
}: {
  table: TableReview;
  cell: ReviewCell;
  doc?: Document;
  position: number;
  total: number;
  /** Name of who is recorded as `by`. */
  person: (by: string) => string;
  readOnly: boolean;
  /** Why the cell cannot be verified, said beside the button. */
  blocked?: string;
  onStep: (by: 1 | -1) => void;
  onClose: () => void;
  onState: (state: HumanState["state"]) => void;
  onAnswer: (text: string) => void;
  onRetry: () => void;
  onOpen: () => void;
  onCopy: (quote: string) => void;
}) {
  const locked = readOnly || !!cell.locked;
  const column = columnOf(table, cell.columnId)!;
  const heading = useRef<HTMLHeadingElement>(null);
  usePanelLayer(heading, onClose);
  const [draft, edit] = useState<string>();
  const { run, human } = cell;
  const citation = citationsOf(table, cell)[0];
  const count = citationsOf(table, cell).length;
  const full =
    run.state !== "answered"
      ? ""
      : run.answer.type === "text"
        ? run.answer.value
        : run.text;
  const source =
    doc && citation?.source.type === "document"
      ? versionOf(doc, citation.source.version)
      : undefined;
  const found = !!citation && !!source && passageFound(citation, source);
  const passage = found ? excerpt(source.text!, citation.quote!) : [];
  const stale = isStale(table, cell);
  const settled = run.state === "answered" || run.state === "not_found";
  const states: [HumanState["state"], string, typeof Check][] = [
    ["verified", "Verificada", CircleCheck],
    ["needs_review", "Por revisar", CircleAlert],
    ["problem", "Reportar problema", CircleX],
  ];
  return (
    <aside className="tr-panel" aria-labelledby="tr-evidence">
      <header>
        <div>
          <h2 id="tr-evidence" ref={heading} tabIndex={-1}>
            {column.name}
          </h2>
          <p>
            {doc?.name ?? "Documento eliminado"} · celda {position} de {total}
          </p>
        </div>
        <IconButton
          label="Celda anterior"
          icon={ChevronUp}
          onClick={() => onStep(-1)}
        />
        <IconButton
          label="Celda siguiente"
          icon={ChevronDown}
          onClick={() => onStep(1)}
        />
        <IconButton label="Cerrar evidencia" icon={X} onClick={onClose} />
      </header>
      <div className="tr-panel-body">
        <section>
          <h3>Pregunta</h3>
          <p>{column.instruction}</p>
        </section>
        <section>
          <div className="tr-between">
            <h3>Respuesta</h3>
            {stale ? (
              <StatusChip status="review" label="Desactualizada" />
            ) : (
              settled && <StatusChip status={chips[human.state]} />
            )}
          </div>
          {draft !== undefined ? (
            <form
              className="tr-edit"
              // Esc leaves the edit, not the panel.
              onKeyDown={(e) => {
                if (e.key !== "Escape") return;
                e.preventDefault();
                edit(undefined);
              }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.trim()) return;
                onAnswer(draft.trim());
                edit(undefined);
              }}
            >
              <textarea
                aria-label="Respuesta"
                autoFocus
                required
                value={draft}
                onChange={(e) => edit(e.target.value)}
              />
              <Button variant="ghost" onClick={() => edit(undefined)}>
                Cancelar
              </Button>
              <Button variant="primary" type="submit">
                Guardar respuesta
              </Button>
            </form>
          ) : (
            <div className="tr-answer">
              <p>
                {run.state === "answered"
                  ? full
                  : run.state === "not_found"
                    ? "No encontrado"
                    : run.state === "failed"
                      ? "Falló: " + run.reason
                      : "No revisado"}
              </p>
              {!locked && run.state !== "running" && (
                <IconButton
                  label="Editar respuesta"
                  icon={Pencil}
                  size="compact"
                  onClick={() => edit(full)}
                />
              )}
            </div>
          )}
          {cell.edited && (
            <small>
              Editada por {person(cell.edited.by)} · tu edición se conserva al
              volver a ejecutar
            </small>
          )}
          {run.state === "not_found" && (
            <small>
              Se buscó: {run.terms.map((t) => "«" + t + "»").join(", ")} ·{" "}
              {run.pagesRead} de {run.pagesTotal} páginas
            </small>
          )}
        </section>
        {run.state === "answered" && run.why && (
          <section>
            <h3>Por qué</h3>
            <p className="tr-muted">{run.why}</p>
          </section>
        )}
        {run.state === "answered" && (
          <section>
            <h3>
              {count ? `Fuente · cita 1 de ${count}` : "Fuente · sin fuente"}
            </h3>
            {citation && (
              <div className="tr-source">
                <div className="tr-source-head">
                  <span>PDF</span>
                  <p>
                    <b>{doc?.name}</b>
                    <small>
                      {[
                        citation.source.type === "document" &&
                          citation.source.page &&
                          `Página ${citation.source.page} de ${doc?.size}`,
                        citation.source.type === "document" &&
                          citation.source.clause,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Versión citada"}
                    </small>
                  </p>
                </div>
                <div className="tr-extract">
                  {passage.length ? (
                    passage.map((p) =>
                      p.quoted ? (
                        <mark key={p.text}>{p.text}</mark>
                      ) : (
                        <p key={p.text}>{p.text}</p>
                      ),
                    )
                  ) : (
                    <p>No se localizó la cita en el documento.</p>
                  )}
                </div>
                <div className="tr-between">
                  <Button
                    variant="ghost"
                    icon={Copy}
                    onClick={() => onCopy(citation.quote ?? "")}
                  >
                    Copiar cita
                  </Button>
                  <Button icon={FileSearch} onClick={onOpen}>
                    Ver en documento
                  </Button>
                </div>
              </div>
            )}
          </section>
        )}
        {citation && (
          <MachineChecks
            checks={citation.checks}
            hint="no sustituyen tu verificación"
          />
        )}
        {run.state === "failed" || stale ? (
          !locked && (
            <Button icon={RefreshCw} onClick={onRetry}>
              {stale ? "Volver a ejecutar" : "Reintentar"}
            </Button>
          )
        ) : settled && !locked ? (
          <section>
            <div className="tr-states">
              {states.map(([state, label, Icon]) => (
                <Button
                  key={state}
                  icon={Icon}
                  variant={state === "problem" ? "ghost" : "secondary"}
                  data-state-button={state}
                  aria-pressed={human.state === state}
                  disabled={state === "verified" && !!blocked}
                  onClick={() => onState(state)}
                >
                  {label}
                  {state === "verified" && <kbd>V</kbd>}
                </Button>
              ))}
            </div>
            {blocked && <small>{blocked}</small>}
          </section>
        ) : (
          <p className="tr-muted">{settled && stateName[human.state]}</p>
        )}
        {!!cell.history.length && (
          <section className="tr-history">
            <h3>Historial</h3>
            <ul>
              {cell.history.toReversed().map((h) => {
                const [verb, Icon] = verbs[h.change];
                return (
                  <li key={h.change + h.at} data-change={h.change}>
                    <Icon aria-hidden="true" />
                    <b>
                      {h.by === "agent" ? "Agente" : person(h.by)} {verb}
                    </b>
                    <time>{stampText(h.at)}</time>
                    {h.detail && <span>{h.detail}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );
}

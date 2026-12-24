// How one agent turn looks: status, step timeline, answer with citations,
// sources, tracked-change cards and questions. It renders a `Turn`, so a live
// stream and a saved message look the same.
import { Fragment, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { StoredCitation } from "../../contracts";
import { isGeneral, TurnView, type TurnViewProps } from "../agent";
import type { Turn, TurnProposal } from "./agent-turn";
import { blockAt, blocksOf, type Block } from "./agent-text";
import { StatusChip } from "@/shared/ui";
import { CitationChip, type Reviewer, type SourceView } from "../verification";
import { diffWords } from "./edits";
import { useSmoothedReveal } from "./reveal";

/** A quiet icon button; its name is also its tooltip. */
export function IconAction({
  label,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      className="iconAction"
      aria-label={label}
      data-tip={label}
      {...props}
    >
      {children}
    </button>
  );
}

const bold = (text: string) =>
  text
    .split(/(\*\*[^*]+\*\*)/)
    .map((part, i) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        part
      ),
    );

function Answer({
  turn,
  shown,
  source,
  openSource,
  activeCitation,
  reviewer,
}: {
  turn: Turn;
  shown: number;
  source: (c: StoredCitation) => SourceView;
  openSource: (index: number) => void;
  activeCitation?: string;
  reviewer?: Reviewer;
}) {
  const visible = turn.text.slice(0, shown);
  const blocks = blocksOf(visible);
  const pills = turn.citations
    .map((citation, i) => ({ citation, i }))
    .filter(({ citation }) => citation.at <= shown);
  // A chip follows the claim it supports; a phone gives chips their own line.
  const offsetOf = (at: number) => Math.min(at, shown);
  const chips = (match: (offset: number) => boolean) => {
    const cites = pills.filter(({ citation }) => match(offsetOf(citation.at)));
    const unsourced = turn.unsourced.filter(
      ({ to }) => to <= shown && match(to),
    );
    if (!cites.length && !unsourced.length) return null;
    return (
      <span className="cites">
        {cites.map(({ citation, i }) => (
          <CitationChip
            key={citation.id}
            citation={citation}
            source={source(citation)}
            total={turn.citations.length}
            active={citation.id === activeCitation}
            reviewer={reviewer}
            open={() => openSource(i)}
          />
        ))}
        {unsourced.map((range) => (
          <StatusChip key={range.from} status="no-source" />
        ))}
      </span>
    );
  };
  const at = (b: number) => chips((o) => blockAt(blocks, o) === b);
  /** A paragraph, cut where its chips go. */
  const paragraph = (b: Block & { kind: "p" }, i: number) => {
    const offsets = [
      ...pills.map(({ citation }) => offsetOf(citation.at)),
      ...turn.unsourced.map(({ to }) => to),
    ];
    const cuts = [...new Set(offsets)]
      .filter((o) => o <= shown && blockAt(blocks, o) === i)
      .sort((x, y) => x - y);
    let from = 0;
    return (
      <>
        {cuts.map((cut) => {
          const to = Math.min(cut - b.start, b.text.length);
          const piece = b.text.slice(from, to);
          from = to;
          const bare = turn.unsourced.some((r) => r.to === cut);
          return (
            <Fragment key={cut}>
              {bare ? (
                <span className="unsourced">{bold(piece)}</span>
              ) : (
                bold(piece)
              )}{" "}
              {chips((o) => o === cut)}
            </Fragment>
          );
        })}
        {bold(b.text.slice(from))}
      </>
    );
  };
  const render = (b: Block, i: number): ReactNode => {
    const tail = b.kind === "p" ? null : at(i);
    switch (b.kind) {
      case "h":
        return (
          <h2 key={i}>
            {bold(b.text)} {tail}
          </h2>
        );
      case "ul":
      case "ol": {
        const List = b.kind;
        return (
          <List key={i}>
            {b.items.map((item, j) => (
              <li key={j}>
                {bold(item)}
                {j === b.items.length - 1 && tail}
              </li>
            ))}
          </List>
        );
      }
      case "table":
        return (
          <div className="answerScroll" key={i}>
            <table>
              <thead>
                <tr>
                  {b.rows[0].map((cell, j) => (
                    <th key={j}>{bold(cell)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.slice(1).map((row, j) => (
                  <tr key={j}>
                    {row.map((cell, k) => (
                      <td key={k}>{bold(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {tail}
          </div>
        );
      default:
        // Not a `p`: a chip opens a popover, which a paragraph cannot hold.
        return (
          <div className="p" key={i}>
            {paragraph(b, i)}
          </div>
        );
    }
  };
  return (
    <div className="answerText">
      {blocks.map(render)}
      {!blocks.length && pills.length > 0 && <div className="p">{at(-1)}</div>}
    </div>
  );
}

export type ProposalView = {
  name: string;
  head?: string;
  tail?: string;
  canApply: boolean;
};
function EditCard({
  proposal,
  view,
  onDecide,
  onView,
}: {
  proposal: TurnProposal;
  view: ProposalView;
  onDecide: (action: "accept" | "reject") => void;
  onView: () => void;
}) {
  const parts = diffWords(proposal.before, proposal.after);
  const pending = proposal.state === "pending";
  return (
    <article className="editCard" data-state={proposal.state}>
      <header>
        <strong>{view.name}</strong>
        {!pending && (
          <span
            className={
              "badge " + (proposal.state === "accepted" ? "success" : "")
            }
          >
            {proposal.state === "accepted" ? "Aplicado" : "Rechazado"}
          </span>
        )}
      </header>
      <p className="editDiff">
        {view.head}
        {parts.map((part, i) =>
          part.type === "del" ? (
            <del key={i}>{part.text}</del>
          ) : part.type === "ins" ? (
            <ins key={i}>{part.text}</ins>
          ) : (
            <span key={i}>{part.text}</span>
          ),
        )}
        {view.tail}
      </p>
      <small>{proposal.rationale}</small>
      <footer>
        {pending && (
          <>
            <button
              type="button"
              className="primary"
              disabled={!view.canApply}
              onClick={() => onDecide("accept")}
            >
              Aceptar
            </button>
            <button type="button" onClick={() => onDecide("reject")}>
              Rechazar
            </button>
          </>
        )}
        <button type="button" className="quiet" onClick={onView}>
          Ver en documento
        </button>
      </footer>
    </article>
  );
}

export function AgentTurn({
  turn,
  animate,
  special,
  source,
  openSource,
  activeCitation,
  reviewer,
  proposal,
  decide,
  decideAll,
  viewProposal,
  actions,
  ...view
}: Omit<TurnViewProps, "answer"> & {
  animate: boolean;
  /** Replaces the text for answers that are cards, tables or schedules. */
  special?: ReactNode;
  source: (c: StoredCitation) => SourceView;
  openSource: (index: number) => void;
  activeCitation?: string;
  reviewer?: Reviewer;
  proposal: (p: TurnProposal) => ProposalView;
  decide: (p: TurnProposal, action: "accept" | "reject") => void;
  decideAll: (action: "accept" | "reject") => void;
  viewProposal: (p: TurnProposal) => void;
}) {
  const running = turn.phase === "running";
  const shown = useSmoothedReveal(turn.text, running, animate);
  const revealed = shown >= turn.text.length;
  const pending = turn.proposals.filter((p) => p.state === "pending");
  const settled = !running && revealed;
  const answer = (
    <>
      {special ??
        (turn.text && (
          <Answer
            turn={isGeneral(turn) ? { ...turn, unsourced: [] } : turn}
            shown={shown}
            source={source}
            openSource={openSource}
            activeCitation={activeCitation}
            reviewer={reviewer}
          />
        ))}
      {settled && turn.proposals.length > 0 && (
        <section className="editCards" aria-label="Cambios propuestos">
          {pending.length > 1 && (
            <div
              className="bulkBar"
              role="group"
              aria-label="Todos los cambios"
            >
              <span>{pending.length} cambios propuestos</span>
              <button
                type="button"
                className="primary"
                onClick={() => decideAll("accept")}
              >
                Aceptar todos
              </button>
              <button type="button" onClick={() => decideAll("reject")}>
                Rechazar todos
              </button>
            </div>
          )}
          {turn.proposals.map((p) => (
            <EditCard
              key={p.proposalId}
              proposal={p}
              view={proposal(p)}
              onDecide={(action) => decide(p, action)}
              onView={() => viewProposal(p)}
            />
          ))}
        </section>
      )}
    </>
  );
  return (
    <TurnView
      turn={turn}
      answer={answer}
      actions={settled ? actions : undefined}
      {...view}
    />
  );
}

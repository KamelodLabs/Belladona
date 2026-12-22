// How one agent turn looks: status, step timeline, answer with citations,
// sources, tracked-change cards and questions. It renders a `Turn`, so a live
// stream and a saved message look the same.
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  BookOpen,
  Check,
  ChevronRight,
  FileText,
  Search,
  Sparkles,
  Square,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import type { StepKind, StoredCitation } from "../../contracts";
import { statusOf, type Turn, type TurnProposal } from "./agent-turn";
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

const stepIcons: Record<StepKind, typeof Search> = {
  search: Search,
  read: FileText,
  tool: Wrench,
  reasoning: Sparkles,
};

function Steps({ turn, id }: { turn: Turn; id: string }) {
  return (
    <ol className="turnSteps" id={id}>
      {turn.steps.map((step) => {
        const Icon = stepIcons[step.kind];
        return (
          <li key={step.id} data-state={step.state}>
            <Icon aria-hidden="true" />
            <span>{step.label}</span>
            {step.detail && <small>{step.detail}</small>}
            <span className="stepMark">
              {step.state === "running" ? (
                <span className="spinner" aria-hidden="true" />
              ) : step.state === "failed" ? (
                <TriangleAlert aria-label="Sin resultado" />
              ) : (
                <Check aria-label="Listo" />
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Thinking, reading, writing, done; the timeline opens while the turn runs. */
function Progress({ turn, revealed }: { turn: Turn; revealed: boolean }) {
  const status = statusOf(turn, revealed);
  const running = status.key !== "done" && turn.phase === "running";
  const [manual, setManual] = useState<boolean>();
  const open = manual ?? turn.phase === "running";
  const id = useId();
  const steps = turn.steps.length;
  const label =
    status.label +
    (steps && !running
      ? " · " + steps + (steps === 1 ? " paso" : " pasos")
      : "");
  const icon =
    status.key === "stopped" ? (
      <Square aria-hidden="true" />
    ) : running || status.key === "writing" ? (
      <span className="spinner" aria-hidden="true" />
    ) : (
      <Check aria-hidden="true" />
    );
  return (
    <div className="turnProgress" data-status={status.key}>
      {steps ? (
        <button
          type="button"
          className={"disclosure turnStatus" + (running ? " working" : "")}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setManual(!open)}
        >
          {icon}
          <span role="status">{label}</span>
          <ChevronRight className="chevron" aria-hidden="true" />
        </button>
      ) : (
        <div className={"turnStatus" + (running ? " working" : "")}>
          {icon}
          <span role="status">{label}</span>
        </div>
      )}
      {steps > 0 && (
        <div className="collapse turnStepsFrame" data-open={open} inert={!open}>
          <div>
            <Steps turn={turn} id={id} />
          </div>
        </div>
      )}
    </div>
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
          return (
            <Fragment key={cut}>
              {bold(piece)} {chips((o) => o === cut)}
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
          <h4 key={i}>
            {bold(b.text)} {tail}
          </h4>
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

function Sources({
  turn,
  source,
  openSource,
}: {
  turn: Turn;
  source: (c: StoredCitation) => SourceView;
  openSource: (index: number) => void;
}) {
  return (
    <section className="turnSources" aria-label="Fuentes">
      <p className="sourcesTitle">Fuentes</p>
      <ol>
        {turn.citations.map((c, i) => {
          const view = source(c);
          return (
            <li key={c.id}>
              <button
                type="button"
                className="source"
                data-state={
                  c.checks.verbatim.result === "passed"
                    ? "verified"
                    : "unverified"
                }
                onClick={() => openSource(i)}
              >
                <BookOpen aria-hidden="true" />
                <span className="citeNum">{i + 1}</span>
                <span>
                  {view.name} · {view.label}
                </span>
                {c.checks.verbatim.result !== "passed" && (
                  <span className="badge warning">
                    <TriangleAlert aria-hidden="true" />
                    No se pudo verificar la cita
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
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

function AskCard({
  ask,
  onChoose,
}: {
  ask: NonNullable<Turn["ask"]>;
  onChoose: (choice: string) => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  return (
    <section className="askCard" aria-label="Pregunta del agente">
      <b>{ask.prompt}</b>
      <div>
        {ask.choices?.map((choice, i) => (
          <button
            key={choice}
            ref={i ? undefined : first}
            type="button"
            className="outline"
            onClick={() => onChoose(choice)}
          >
            {choice}
          </button>
        ))}
      </div>
    </section>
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
  choose,
  actions,
}: {
  turn: Turn;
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
  choose: (choice: string) => void;
  actions?: ReactNode;
}) {
  const running = turn.phase === "running";
  const shown = useSmoothedReveal(turn.text, running, animate);
  const revealed = shown >= turn.text.length;
  const pending = turn.proposals.filter((p) => p.state === "pending");
  const settled = !running && revealed;
  return (
    <div className="agentTurn" data-phase={turn.phase}>
      {(running || turn.steps.length > 0 || !revealed || animate) && (
        <Progress turn={turn} revealed={revealed} />
      )}
      {special ??
        (turn.text && (
          <Answer
            turn={turn}
            shown={shown}
            source={source}
            openSource={openSource}
            activeCitation={activeCitation}
            reviewer={reviewer}
          />
        ))}
      {turn.phase === "stopped" && (
        <p className="stoppedNote">Respuesta detenida antes de terminar.</p>
      )}
      {settled && turn.citations.length > 0 && !special && (
        <Sources turn={turn} source={source} openSource={openSource} />
      )}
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
      {turn.phase === "awaiting_input" && turn.ask && (
        <AskCard ask={turn.ask} onChoose={choose} />
      )}
      <div className="turnActions" data-ready={settled}>
        {settled && actions}
      </div>
    </div>
  );
}

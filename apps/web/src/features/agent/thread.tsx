import { useId, useState, type ReactNode } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  CircleStop,
  CircleX,
  FileCheck,
  FileMinus,
  FileX,
  Lightbulb,
  LoaderCircle,
  RotateCw,
  Scale,
  Search,
  TriangleAlert,
  Unlink,
  CircleDashed,
  Wrench,
} from "lucide-react";
import type { StepKind } from "../../contracts";
import type { Turn } from "../overview/agent-turn";
import { Button, StatusChip, Tag } from "../../shared/ui";
import {
  ConfirmationCard,
  Paused,
  Question,
  type ConfirmHandlers,
} from "./cards";

const stepIcons: Record<StepKind, typeof Search> = {
  reasoning: Lightbulb,
  search: Search,
  read: BookOpen,
  tool: Wrench,
};

const seconds = (s: number) =>
  s < 60 ? s + " s" : Math.round(s / 60) + " min";

const extension = (name: string) =>
  (name.match(/\.([a-z0-9]{2,4})$/i)?.[1] ?? "doc").toUpperCase();

function Sources({ turn, long }: { turn: Turn; long?: boolean }) {
  return (
    <ul className="agSources" data-long={long || undefined}>
      {turn.sources?.map((s) => (
        <li key={s.docId}>
          <Tag>{extension(s.name)}</Tag>
          <span className="agSourceName">
            {s.name.replace(/\.\w+$/, "")}
            <span className="agExt">{/\.\w+$/.exec(s.name)?.[0]}</span>
          </span>
          {s.terms?.map((term) => (
            <span key={term} className="agTerm">
              <Search aria-hidden="true" />
              {term}
            </span>
          ))}
          {long ? (
            <span className="agRead" data-failed={s.error ? true : undefined}>
              {s.error ?? "Leyendo " + s.percent + " %"}
            </span>
          ) : (
            <>
              <span
                className="agRead"
                data-done={s.percent >= 100 || undefined}
                data-phone={
                  s.percent >= 100 ? undefined : "Leyendo " + s.percent + " %"
                }
              >
                {s.percent >= 100 ? "Leído" : "Leído " + s.percent + " %"}
              </span>
              <span className="agTrack" aria-hidden="true">
                <span style={{ inlineSize: Math.min(s.percent, 100) + "%" }} />
              </span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function statusLine(turn: Turn) {
  const label = turn.progress?.label;
  switch (turn.phase) {
    case "running":
      return {
        icon: LoaderCircle,
        tone: "accent",
        label: label ?? (turn.text ? "Escribiendo" : "Pensando"),
      };
    case "stopped":
      return { icon: CircleStop, tone: "ink", label: "Detenido" };
    case "error":
      return { icon: CircleX, tone: "issue", label: "No se pudo completar" };
    default:
      return label
        ? { icon: BookOpen, tone: "ink", label }
        : { icon: CircleCheck, tone: "ink", label: "Listo" };
  }
}

/** One line that always says what is happening, and the trace behind it. */
function RunStatus({ turn }: { turn: Turn }) {
  const running = turn.phase === "running";
  const long = turn.progress?.total !== undefined;
  const [manual, setManual] = useState<boolean>();
  const open = manual ?? (running && !long && !turn.draft);
  const id = useId();
  const { icon: Icon, tone, label } = statusLine(turn);
  const has = turn.steps.length > 0 || !!turn.sources?.length;
  const elapsed = turn.progress?.elapsed;
  const Chevron = open || long ? ChevronDown : ChevronRight;
  return (
    <div className="agRun">
      <button
        type="button"
        className="agStatus"
        aria-expanded={has ? open : undefined}
        aria-controls={has && open ? id : undefined}
        disabled={!has}
        onClick={() => setManual(!open)}
      >
        <Icon
          data-tone={tone}
          className={running ? "ui-spin" : undefined}
          aria-hidden="true"
        />
        <span role="status">{label}</span>
        {elapsed !== undefined && (
          <span className="agTimer" aria-hidden="true">
            · {seconds(elapsed)}
          </span>
        )}
        {(has || elapsed !== undefined) && (
          <Chevron className="agChevron" aria-hidden="true" />
        )}
      </button>
      {has && open && !long && (
        <ol className="agTrace" id={id}>
          {turn.steps.map((step) => {
            const failed = step.state === "failed";
            const StepIcon = failed ? CircleX : stepIcons[step.kind];
            return (
              <li key={step.id} data-state={step.state}>
                <b>
                  <StepIcon aria-hidden="true" />
                  {step.label}
                </b>
                {step.detail && <p>{step.detail}</p>}
                {step.kind === "read" && <Sources turn={turn} />}
              </li>
            );
          })}
        </ol>
      )}
      {running && turn.progress?.next?.length ? (
        <p className="agQueue">En cola: {turn.progress.next.join(" · ")}</p>
      ) : null}
    </div>
  );
}

function LongRun({ turn }: { turn: Turn }) {
  const p = turn.progress!;
  const read = p.read ?? 0,
    total = p.total!;
  return (
    <>
      <section className="agProgress">
        <header>
          <b>
            {read} de {total} leídos
          </b>
          <span>{p.found}</span>
        </header>
        <div
          className="agBar"
          role="progressbar"
          aria-label="Documentos leídos"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={read}
        >
          <span style={{ inlineSize: (100 * read) / total + "%" }} />
        </div>
        <footer>
          <span data-tone="accent">En curso {p.running ?? 0}</span>
          <span>En cola {p.queued ?? 0}</span>
          <span data-tone="issue">Fallidos {p.failed ?? 0}</span>
        </footer>
      </section>
      <div id="long-sources">
        <Sources turn={turn} long />
      </div>
      <p className="agNote">
        Puedes salir de esta conversación: sigo trabajando y te aviso en la
        Bandeja al terminar.
      </p>
    </>
  );
}

function Receipt({ receipt }: { receipt: NonNullable<Turn["receipt"]> }) {
  const [open, set] = useState(false);
  const id = useId();
  const { read, skipped, failed, searched } = receipt;
  return (
    <>
      {searched && (
        <p className="agSearched">
          Busqué
          {searched.map((term) => (
            <span key={term} className="agTerm">
              <Search aria-hidden="true" />
              {term}
            </span>
          ))}
        </p>
      )}
      <div className="agReceipt">
        <span>
          <FileCheck aria-hidden="true" />
          Leídos {read.length}
        </span>
        <span>
          <FileMinus aria-hidden="true" />
          Omitidos {skipped.length}
        </span>
        <span data-failed={failed.length > 0 || undefined}>
          <FileX aria-hidden="true" />
          Fallidos {failed.length}
        </span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => set(!open)}
        >
          Ver detalle
        </button>
      </div>
      {open && (
        <ul className="agDetail" id={id}>
          {[...read, ...skipped, ...failed].map((item) => (
            <li key={item.docId}>
              {item.name}
              {item.reason && <small>{item.reason}</small>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ToVerify({ turn, items }: { turn: Turn; items: string[] }) {
  const open = turn.citations.filter((c) => c.human.state === "unverified");
  const unsourced = items.filter((i) => i.startsWith("Sin fuente")).length;
  const count = items.length - unsourced;
  return (
    <section className="agVerify" aria-label="Puntos a verificar">
      <header>
        <h2>Puntos a verificar</h2>
        {open.length > 0 && (
          <StatusChip status="unverified" label={count + " sin verificar"} />
        )}
        {unsourced > 0 && (
          <StatusChip status="no-source" label={unsourced + " sin fuente"} />
        )}
      </header>
      <ul>
        {items.map((item) => (
          <li key={item}>
            {item.startsWith("Sin fuente") ? (
              <Unlink aria-hidden="true" />
            ) : (
              <CircleDashed aria-hidden="true" />
            )}
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A whole answer with nothing behind it is quoted and labelled as such. */
export const isGeneral = (turn: Turn) =>
  !!turn.text &&
  !turn.citations.length &&
  turn.unsourced.some((u) => u.from === 0 && u.to >= turn.text.length);

export type TurnViewProps = ConfirmHandlers & {
  turn: Turn;
  /** The answer itself; plain text when the caller draws no citations. */
  answer?: ReactNode;
  actions?: ReactNode;
  onAnswer?: (choice?: string) => void;
  onRetry?: () => void;
  onResume?: () => void;
  blocked?: ReactNode;
  pausedTitle?: string;
  /** Uploads waiting for processing, for a paused run. */
  queued?: number;
  onCoverage?: (action: "request" | "documents", jurisdiction: string) => void;
  onCheckLaw?: () => void;
};

export function TurnView({
  turn,
  answer = turn.text && <p className="agProse">{turn.text}</p>,
  actions,
  onAnswer,
  onRetry,
  onResume,
  blocked,
  pausedTitle,
  queued,
  onCoverage,
  onCheckLaw,
  ...confirm
}: TurnViewProps) {
  const general = isGeneral(turn);
  const { readOnly } = confirm;
  const c = turn.confirmation;
  const long = turn.progress?.total !== undefined;
  const ran =
    turn.phase === "running" ||
    !!turn.progress ||
    turn.steps.length > 0 ||
    turn.phase === "stopped";
  return (
    <div className="agTurn" data-phase={turn.phase}>
      {ran && <RunStatus turn={turn} />}
      {long && turn.phase === "running" && <LongRun turn={turn} />}
      {turn.coverage && (
        <section className="agCoverage" aria-label="Sin cobertura">
          <h2>
            <TriangleAlert aria-hidden="true" />
            Sin cobertura para esta jurisdicción · {turn.coverage.jurisdiction}
          </h2>
          <p>{turn.coverage.detail}</p>
          {!readOnly && (
            <footer>
              <Button
                variant="primary"
                onClick={() =>
                  onCoverage?.("request", turn.coverage!.jurisdiction)
                }
              >
                Pedir cobertura
              </Button>
              <Button
                onClick={() =>
                  onCoverage?.("documents", turn.coverage!.jurisdiction)
                }
              >
                Continuar solo con documentos
              </Button>
            </footer>
          )}
        </section>
      )}
      {general && (
        <p className="agGeneral">
          <StatusChip status="no-source" />
          No está en el expediente ni consulté una fuente legal: es conocimiento
          general sin verificar, no lo cites.
        </p>
      )}
      {general ? <blockquote>{answer}</blockquote> : answer}
      {turn.phase === "stopped" && (
        <p className="agNote">Respuesta detenida antes de terminar.</p>
      )}
      {turn.phase === "error" && (
        <div className="agFailed" role="alert">
          <CircleX aria-hidden="true" />
          <span>
            <b>La respuesta se interrumpió</b>
            <small>
              {turn.error?.message} El texto anterior está incompleto y se
              conserva.
            </small>
          </span>
          {!readOnly && (
            <Button icon={RotateCw} onClick={onRetry}>
              Reintentar
            </Button>
          )}
        </div>
      )}
      {turn.draft && (
        <section className="agDraftSources" aria-label="Fuentes del borrador">
          <h2>Fuentes del borrador</h2>
          <ol>
            {turn.draft.sources.map((source, i) => (
              <li key={source}>
                <span className="cite">{i + 1}</span>
                {source}
              </li>
            ))}
          </ol>
        </section>
      )}
      {turn.toVerify && <ToVerify turn={turn} items={turn.toVerify} />}
      {turn.receipt && <Receipt receipt={turn.receipt} />}
      {turn.law && (
        <p className="agLaw">
          <Scale aria-hidden="true" />
          Derecho aplicado: {turn.law}
        </p>
      )}
      {general && !readOnly && (
        <Button className="agStart" icon={Search} onClick={onCheckLaw}>
          Comprobar en Leyes y criterios
        </Button>
      )}
      {c && (
        <ConfirmationCard key={c.id + c.state} confirmation={c} {...confirm} />
      )}
      {turn.ask && turn.phase === "awaiting_input" && (
        <Question ask={turn.ask} onAnswer={onAnswer} readOnly={readOnly} />
      )}
      {turn.pause && turn.phase === "paused" && (
        <Paused
          pause={turn.pause}
          onResume={onResume}
          readOnly={readOnly}
          blocked={blocked}
          title={pausedTitle}
          queued={queued}
        />
      )}
      {turn.resumed && <p className="agNote">Continuó donde se quedó</p>}
      {(turn.phase === "awaiting_input" ||
        (turn.phase === "awaiting_confirmation" &&
          c?.authority === "confirm")) && (
        <p className="agStatus agAwait" role="alert">
          <CircleHelp data-tone="review" aria-hidden="true" />
          {turn.phase === "awaiting_input"
            ? "Esperando tu respuesta"
            : "Esperando tu confirmación"}
        </p>
      )}
      {actions && !general && !turn.receipt?.searched && (
        <div className="agActions">{actions}</div>
      )}
    </div>
  );
}

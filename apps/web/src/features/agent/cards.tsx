import { useState, type FormEvent, type ReactNode } from "react";
import {
  Calendar,
  Check,
  ChevronDown,
  CirclePause,
  FileText,
  Hourglass,
  TriangleAlert,
  X,
} from "lucide-react";
import type { Confirmation } from "../../contracts";
import type { Turn } from "../overview/agent-turn";
import { Avatar, Button, Checkbox, Radio, StatusChip } from "../../shared/ui";
import { canAct, confirmOnce, isBlocked } from "./rules";

/** The date field can be cleared, and a proposal may carry anything. */
export const shortDate = (day: string) => {
  const date = new Date(day.slice(0, 10) + "T00:00:00Z");
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
        .format(date)
        .replace(/\./g, "");
};

export function Question({
  ask,
  onAnswer,
  readOnly,
}: {
  ask: NonNullable<Turn["ask"]>;
  onAnswer?: (choice?: string) => void;
  /** The question is read, not answered. */
  readOnly?: boolean;
}) {
  const [chosen, choose] = useState(ask.choices?.[0]);
  return (
    <form
      className="agCard agQuestion"
      aria-label="Pregunta del agente"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onAnswer?.(chosen);
      }}
    >
      <fieldset disabled={readOnly}>
        <legend>{ask.prompt}</legend>
        {ask.context && <p>{ask.context}</p>}
        {ask.choices?.map((choice, i) => (
          <label key={choice} data-chosen={choice === chosen || undefined}>
            <Radio
              label={choice}
              hideLabel
              name={ask.inputId}
              checked={choice === chosen}
              onChange={() => choose(choice)}
            />
            <span>
              <b>{choice}</b>
              {ask.details?.[i] && <small>{ask.details[i]}</small>}
            </span>
          </label>
        ))}
      </fieldset>
      {!readOnly && (
        <footer>
          <span>Enter para continuar</span>
          <Button variant="ghost" onClick={() => onAnswer?.()}>
            Omitir
          </Button>
          <Button type="submit" variant="primary">
            {ask.verb ?? "Continuar"}
          </Button>
        </footer>
      )}
    </form>
  );
}

function Outbound({ check }: { check: NonNullable<Confirmation["outbound"]> }) {
  return (
    <section className="agOutbound" aria-label="Antes de que salga">
      <h3>Antes de que salga</h3>
      <dl>
        <dt>Destinatario</dt>
        <dd>
          {check.recipients.map((r) => r.name + " · " + r.address).join(", ")}
        </dd>
        <dt>Qué sale</dt>
        <dd>{check.leaves}</dd>
        {check.stays && (
          <>
            <dt>Qué no sale</dt>
            <dd>{check.stays}</dd>
          </>
        )}
      </dl>
      {check.warnings.map((w) => (
        <p key={w.text} className="agWarning">
          <TriangleAlert aria-hidden="true" />
          {w.text}
        </p>
      ))}
    </section>
  );
}

const Effects = ({
  title,
  items,
  icon: Icon,
}: {
  title: string;
  items: string[];
  icon: typeof Check;
}) =>
  items.length ? (
    <section className="agEffects">
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>
            <Icon aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  ) : null;

export type ConfirmHandlers = {
  external?: boolean;
  /** A Lector reads the card and decides nothing. */
  readOnly?: boolean;
  members?: string[];
  onConfirm?: (c: Confirmation, send: boolean) => unknown;
  onRequest?: (c: Confirmation, send: boolean) => unknown;
  onCancel?: (c: Confirmation) => void;
};

export function ConfirmationCard({
  confirmation: c,
  external,
  readOnly,
  members = [],
  onConfirm,
  onRequest,
  onCancel,
}: { confirmation: Confirmation } & ConfirmHandlers) {
  const [send, setSend] = useState(true);
  const [items, edit] = useState(c.items ?? []);
  const authority = canAct(c, { external });
  const blocked = isBlocked(c, send);
  const [act] = useState(() =>
    confirmOnce((confirmation: Confirmation, out: boolean) =>
      (authority === "request" ? onRequest : onConfirm)?.(confirmation, out),
    ),
  );
  if (c.state === "cancelled")
    return <p className="agNote">Cancelado. No se hizo nada.</p>;
  if (c.state === "done" && c.result)
    return (
      <>
        <section className="agCard agDone" aria-label={c.result.summary}>
          <header>
            <b>{c.result.summary}</b>
            {c.items && (
              <StatusChip
                status="unverified"
                label={c.items.length + " sin verificar"}
              />
            )}
          </header>
          <ul>
            {c.items?.map((item) => (
              <li key={item.id}>
                <span>{item.name}</span>
                <span>{shortDate(item.date)}</span>
                <span>{item.owner}</span>
              </li>
            ))}
          </ul>
        </section>
        <p className="agProse">{c.result.note}</p>
      </>
    );
  if (c.approval?.state === "pending")
    return (
      <section className="agCard agWaiting" aria-label="Aprobación pendiente">
        <header>
          <Hourglass aria-hidden="true" />
          <span>
            <b>Esperando a {c.approval.approver}</b>
            <small>{c.approval.sent}</small>
          </span>
          {!readOnly && (
            <Button onClick={() => onCancel?.(c)}>Retirar solicitud</Button>
          )}
        </header>
        <dl>
          {c.approval.effects?.map(([term, text]) => (
            <div key={term} data-warning={term === "Aviso" || undefined}>
              <dt>{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>
    );
  const names = [...new Set([...members, ...items.map((i) => i.owner)])];
  const change = (id: string, patch: Partial<(typeof items)[number]>) =>
    edit(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  return (
    <form
      className="agCard agConfirm"
      aria-label={c.title}
      onSubmit={(e) => {
        e.preventDefault();
        if (authority !== "denied" && !blocked)
          act({ ...c, items: c.items && items }, send);
      }}
    >
      <h3 className="agCardTitle">{c.title}</h3>
      {authority === "request" && c.approval && (
        <div className="agApproval">
          <Avatar name={c.approval.approver} />
          <span>
            <b>{c.approval.title}</b>
            <small>{c.approval.reason}</small>
          </span>
        </div>
      )}
      {c.items && (
        <fieldset className="agRows" disabled={readOnly}>
          <span>Plazo</span>
          <span>Fecha</span>
          <span>Responsable</span>
          {items.map((item) => (
            <div key={item.id} className="agRow">
              <input
                className="ui-field-box"
                aria-label={"Plazo: " + item.name}
                value={item.name}
                onChange={(e) => change(item.id, { name: e.target.value })}
              />
              <span className="agDate ui-field-box">
                <span aria-hidden="true">{shortDate(item.date)}</span>
                <Calendar aria-hidden="true" />
                <input
                  type="date"
                  aria-label={"Fecha: " + item.name}
                  value={item.date}
                  onChange={(e) =>
                    e.target.value && change(item.id, { date: e.target.value })
                  }
                />
              </span>
              <span className="ui-select">
                <select
                  className="ui-field-box"
                  aria-label={"Responsable: " + item.name}
                  value={item.owner}
                  onChange={(e) => change(item.id, { owner: e.target.value })}
                >
                  {names.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
              <small>
                <FileText aria-hidden="true" />
                {item.source}
              </small>
            </div>
          ))}
        </fieldset>
      )}
      {c.option && (
        <Checkbox
          disabled={readOnly}
          label={c.option}
          checked={send}
          onChange={(e) => setSend(e.target.checked)}
        />
      )}
      {c.outbound && (!c.option || send) && <Outbound check={c.outbound} />}
      <Effects title="Qué sucederá" items={c.will} icon={Check} />
      <Effects title="Qué no sucederá" items={c.wont} icon={X} />
      {authority === "denied" && (
        <p className="agNote">
          Tu cuenta no puede confirmar esta acción. Pídela a alguien del
          despacho.
        </p>
      )}
      {blocked && (
        <p className="agNote" role="alert" id={c.id + "-blocked"}>
          No se puede enviar mientras haya un aviso que bloquea.
        </p>
      )}
      {!readOnly && (
        <footer>
          <Button variant="ghost" onClick={() => onCancel?.(c)}>
            Cancelar
          </Button>
          {authority !== "denied" && (
            <Button
              type="submit"
              variant="primary"
              loading={c.state === "working"}
              disabled={blocked}
              aria-describedby={blocked ? c.id + "-blocked" : undefined}
            >
              {authority === "request"
                ? "Pedir aprobación"
                : c.option && !send
                  ? "Crear plazos"
                  : c.verb}
            </Button>
          )}
        </footer>
      )}
    </form>
  );
}

const pauseTitles = {
  weekly_limit: "Alcanzaron el límite semanal.",
  own_ceiling: "Llegaste a tu límite dentro del despacho",
  agent_read_only: "Tu cuenta solo puede leer.",
};

/** A run stopped by a limit. Only a person starts it again. */
export function Paused({
  pause,
  onResume,
  blocked,
  title,
  queued = 0,
  readOnly,
}: {
  pause: NonNullable<Turn["pause"]>;
  readOnly?: boolean;
  /** Uploaded files waiting for usage to be processed. */
  queued?: number;
  onResume?: () => void;
  /** While the limit holds: what can be done instead of resuming. */
  blocked?: ReactNode;
  /** The limit with the date it resets. */
  title?: string;
}) {
  const waiting = queued
    ? [
        queued === 1
          ? "1 archivo recién subido espera en cola de procesamiento"
          : queued +
            " archivos recién subidos esperan en cola de procesamiento",
      ]
    : [];
  return (
    <>
      <p className="agStatus" role="alert">
        <CirclePause data-tone="review" aria-hidden="true" />
        <b>{title ?? pauseTitles[pause.reason]}</b>
        <span>· trabajo guardado</span>
      </p>
      <section className="agCard agPaused" aria-label="Trabajo en pausa">
        {(
          [
            ["Hecho", pause.done],
            ["Pendiente", [...pause.pending, ...waiting]],
          ] as const
        ).map(([title, items]) => (
          <div key={title}>
            <h3>{title}</h3>
            <ul>
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
        {(!readOnly && blocked) || (
          <>
            <p>
              Nada se pierde. No se reanuda solo. Leer, buscar, editar y
              exportar siguen funcionando.
            </p>
            {!readOnly && (
              <footer>
                <Button variant="primary" onClick={onResume}>
                  Reanudar
                </Button>
              </footer>
            )}
          </>
        )}
      </section>
    </>
  );
}

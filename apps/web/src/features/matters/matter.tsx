/** Header, summary and sharing of one matter. */
import {
  CalendarClock,
  CircleDashed,
  Eye,
  EyeOff,
  Inbox,
  Lock,
  Ellipsis,
  MessageCircle,
  Pencil,
  Plus,
  ScanText,
  Share,
  Table2,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useRef } from "react";
import type {
  Chat,
  Client,
  Document,
  KeyFact,
  Matter,
  NextStep,
  Review,
  Share as ShareLink,
} from "../../contracts";
import {
  Avatar,
  Button,
  IconButton,
  MatterHeader,
  Menu,
  MenuItem,
  Stepper,
  StatusChip,
  Tabs,
  Tag,
} from "@/shared/ui";
import {
  currencyNames,
  date,
  dayOf,
  daysFrom,
  extension,
  moment,
  shareState,
  stagesOf,
  types,
} from "./model";
import { Chips } from "./chips";
import { rove } from "./rows";

export const matterTabs = [
  ["summary", "Resumen"],
  ["docs", "Documentos"],
  ["work", "Trabajo"],
  ["agenda", "Agenda"],
  ["activity", "Actividad"],
] as const;

const numbered = (folio?: string) => /^\d/.test(folio ?? "");

export function MatterHead({
  matter,
  client,
  requests,
  tab,
  readOnly,
  phone,
  onStage,
  onShare,
  onAsk,
  onEdit,
  onArchive,
}: {
  matter: Matter;
  client?: Client;
  requests: number;
  tab: string;
  readOnly: boolean;
  /** The phone says who against whom and keeps only the tabs. */
  phone?: boolean;
  onStage: (stage: string) => void;
  onShare: () => void;
  onAsk: () => void;
  onEdit: () => void;
  onArchive: () => void;
}) {
  // On a narrow screen the tabs scroll: the current one must be in sight.
  const nav = useRef<HTMLDivElement>(null);
  useEffect(() => {
    nav.current
      ?.querySelector("[aria-current=page]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [tab, phone]);
  const open =
    requests === 1 ? "1 solicitud abierta" : requests + " solicitudes abiertas";
  return (
    <MatterHeader
      title={matter.name}
      tags={<Tag>{[matter.tag, matter.place].filter(Boolean).join(" · ")}</Tag>}
      team={[matter.owner, ...(matter.team ?? [])].filter(
        (x) => x !== undefined,
      )}
      actions={
        <span className="mx-actions">
          {!readOnly && requests > 0 && (
            <span className="mx-requests">
              <StatusChip status="info" label={open} onClick={onShare} />
              <span className="mx-short">
                <StatusChip
                  status="info"
                  label={open.replace(/ abiertas?$/, "")}
                  onClick={onShare}
                />
              </span>
            </span>
          )}
          {!readOnly && (
            <Button className="mx-share" icon={Share} onClick={onShare}>
              Compartir
            </Button>
          )}
          <Button
            variant="primary"
            icon={MessageCircle}
            aria-label="Preguntar al agente"
            onClick={onAsk}
          >
            <span>
              Preguntar<span className="mx-long"> al agente</span>
            </span>
          </Button>
          {!readOnly && (
            <Menu
              label="Más acciones"
              trigger={(props) => (
                <IconButton label="Más acciones" icon={Ellipsis} {...props} />
              )}
            >
              <MenuItem className="mx-only-narrow" onClick={onShare}>
                Compartir
              </MenuItem>
              <MenuItem onClick={onEdit}>Editar expediente</MenuItem>
              <MenuItem onClick={onArchive}>Archivar expediente</MenuItem>
            </Menu>
          )}
        </span>
      }
      meta={(phone
        ? [
            client
              ? client.name +
                (matter.counterparty ? " vs. " + matter.counterparty : "")
              : "",
            matter.folio ?? "",
          ]
        : [
            matter.folio
              ? (numbered(matter.folio) ? "Exp. " : "") + matter.folio
              : "",
            client ? "Cliente: " + (client.legal ?? client.name) : "",
            matter.counterparty ? "Contraparte: " + matter.counterparty : "",
          ]
      ).filter(Boolean)}
      stepper={
        <Stepper
          stages={stagesOf(matter.typeId, matter.status)}
          current={matter.status ?? ""}
          onSelect={readOnly ? undefined : onStage}
        />
      }
      tabs={
        <div className="mx-tabs" ref={nav}>
          <Tabs label="Secciones del expediente">
            {matterTabs.map(([key, label]) => (
              <a
                key={key}
                href={`/cases/${matter.id}/${key}`}
                aria-current={tab === key ? "page" : undefined}
              >
                {label}
              </a>
            ))}
          </Tabs>
        </div>
      }
    />
  );
}

const stepIcons = {
  deadline: CalendarClock,
  confirm: CircleDashed,
  review: Table2,
  request: Inbox,
  ocr: ScanText,
  payment: ScanText,
};

function when(step: NextStep, today: string) {
  if (!step.due) return ["Sin fecha", ""];
  if (step.time) return [date(step.due, false) + " · " + step.time, ""];
  const n = daysFrom(step.due, today);
  const far = step.due.slice(0, 4) !== today.slice(0, 4) || n > 90;
  const distance =
    n < 0 ? "vencido" : n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`;
  return [
    date(step.due, far) + " · " + distance,
    n < 0 ? "issue" : step.kind === "deadline" && n <= 14 ? "review" : "",
  ];
}

export const workMeta = (work: Chat | Review) =>
  work.kind === "chat" ? "Conversación" : "Revisión";

export function Summary({
  matter,
  client,
  steps,
  work,
  today,
  readOnly,
  reader,
  onStep,
  onWork,
  onAllWork,
  onSource,
  onEditFacts,
}: {
  matter: Matter;
  client?: Client;
  steps: NextStep[];
  work: (Chat | Review)[];
  today: string;
  readOnly: boolean;
  /** Who is reading without permission to edit. */
  reader?: string;
  onStep: (step: NextStep) => void;
  onWork: (work: Chat | Review) => void;
  onAllWork: () => void;
  onSource: (fact: KeyFact) => void;
  onEditFacts: () => void;
}) {
  const currency = matter.currency ?? matter.value?.currency;
  const groups: [string, string | undefined][][] = [
    [
      ["Cliente", client?.legal ?? client?.name],
      ["Contacto", matter.contact],
      ["Contraparte", matter.counterparty],
      ["Parte representada", matter.representedParty],
    ],
    [
      ["Área", matter.tag],
      ["Tipo", typeLabel(matter)],
      ["Ley aplicable", matter.governingLaw],
      ["Foro o sede", matter.venue],
      ["Idioma de trabajo", matter.language],
      [
        "Moneda",
        currency && currency + " · " + (currencyNames[currency] ?? currency),
      ],
    ],
    [
      ["Número", matter.folio?.replace(/^Arbitraje /, "")],
      ["Apertura", matter.opened && date(matter.opened)],
      ["Vigencia", matter.validUntil && "hasta " + date(matter.validUntil)],
      ["Tribunal", matter.tribunal],
      ["Responsable", matter.owner],
      ["Equipo", matter.team?.join(", ")],
    ],
  ];
  return (
    <div className="mx-summary" data-readonly={readOnly || undefined}>
      <div className="mx-main">
        <section aria-labelledby="mx-next">
          <div className="mx-head">
            <h2 id="mx-next">Qué sigue</h2>
            <span>
              {steps.length} {steps.length === 1 ? "pendiente" : "pendientes"}
              <a className="mx-props-link" href="#mx-props">
                {" "}
                · Propiedades ›
              </a>
            </span>
          </div>
          <ul className="mx-rows" onKeyDown={rove}>
            {steps.map((step) => {
              const Icon = stepIcons[step.kind];
              const [text, tone] = when(step, today);
              return (
                <li key={step.title} className="mx-step">
                  <Icon aria-hidden="true" />
                  <span>
                    <b>{step.title}</b>
                    <small>{step.detail}</small>
                  </span>
                  <span className="mx-due" data-tone={tone || undefined}>
                    {text}
                  </span>
                  <span className="mx-act">
                    {!readOnly && step.action && (
                      <Button
                        size="compact"
                        data-row
                        onClick={() => onStep(step)}
                      >
                        {step.action}
                      </Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {!steps.length && <p className="mx-none">Nada pendiente.</p>}
        </section>
        <section aria-labelledby="mx-work">
          <div className="mx-head">
            <h2 id="mx-work">Trabajo reciente</h2>
            <button type="button" onClick={onAllWork}>
              Ver todo en Trabajo
            </button>
          </div>
          <ul className="mx-rows" onKeyDown={rove}>
            {work
              .toSorted((a, b) => b.at - a.at)
              .slice(0, 3)
              .map((w) => {
                const Icon = w.kind === "chat" ? MessageCircle : Table2;
                return (
                  <li key={w.id} className="mx-work">
                    <Icon aria-hidden="true" />
                    <button type="button" data-row onClick={() => onWork(w)}>
                      <b>{w.name}</b>
                      <small>
                        {[
                          w.kind === "chat"
                            ? "Conversación"
                            : "Revisión en tabla",
                          w.owner,
                          moment(w.at, today),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </button>
                    <Chips work={w} worst />
                  </li>
                );
              })}
          </ul>
          {!work.length && <p className="mx-none">Aún no hay trabajo.</p>}
        </section>
        <section aria-labelledby="mx-facts">
          <div className="mx-head">
            <h2 id="mx-facts">Hechos clave</h2>
          </div>
          {matter.facts?.length ? (
            <ul className="mx-facts">
              {matter.facts.map((fact) => (
                <li key={fact.text}>
                  {fact.text}
                  {fact.source !== undefined && (
                    <button
                      type="button"
                      className="mx-cite"
                      aria-label={"Fuente " + fact.source}
                      onClick={() => onSource(fact)}
                    >
                      {fact.source}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mx-text">
              {matter.text || "Sin hechos registrados."}
            </p>
          )}
          <p className="mx-note">
            {matter.factsNote}
            {!readOnly && (
              <Button variant="ghost" icon={Pencil} onClick={onEditFacts}>
                Editar
              </Button>
            )}
          </p>
        </section>
      </div>
      <aside className="mx-props" id="mx-props" aria-label="Propiedades">
        <h2>Propiedades</h2>
        {groups.map((rows, i) => (
          <dl key={i}>
            {rows
              .filter(([, value]) => value)
              .map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
        ))}
        <p className="mx-access-label">Acceso</p>
        <p className="mx-access">
          <Lock aria-hidden="true" />
          <b>
            {matter.access === "team"
              ? reader
                ? "Equipo del expediente"
                : "Solo equipo del expediente"
              : "Todo el despacho"}
          </b>
        </p>
        <p className="mx-access-note">
          {reader
            ? reader + " tiene acceso de Lector a este expediente."
            : matter.access === "team"
              ? "El resto del despacho no ve este expediente ni puede citarlo."
              : "Todo el despacho puede verlo y citarlo."}
        </p>
      </aside>
    </div>
  );
}

function typeLabel(matter: Matter) {
  return types[matter.typeId ?? ""]?.label;
}

const states = {
  open: ["info", "Abierta"],
  delivered: ["verified", "Entregada"],
  expired: ["unverified", "Expirada"],
} as const;

export function ShareContent({
  matter,
  shares,
  docs,
  today,
  onAccess,
  onNew,
}: {
  matter: Matter;
  shares: ShareLink[];
  docs: Document[];
  today: string;
  onAccess: () => void;
  onNew: () => void;
}) {
  const contact = matter.contact?.split(" · ")[0];
  // The same copy can travel in more than one link: it is listed once.
  const copies = [
    ...new Map(shares.flatMap((s) => s.copies ?? []).map((c) => [c.id, c])),
  ].map(([, c]) => c);
  const published = copies.map((c) => ({
    name: c.name,
    version: (c.versions?.length ?? 0) + 1,
    source: docs.find((d) => d.id === c.id),
  }));
  return (
    <>
      <div className="mx-share-body">
        <h3>{contact ?? "El cliente"} verá</h3>
        <ul>
          <li>
            <Eye aria-hidden="true" />
            Las solicitudes abiertas y sus archivos
          </li>
          {published.length > 0 && (
            <li>
              <Eye aria-hidden="true" />
              Las copias publicadas:{" "}
              {published.map((p) => `${p.name} (v${p.version})`).join(", ")}
            </li>
          )}
        </ul>
        <h3>No verá</h3>
        <ul>
          {[
            "Borradores, comentarios y notas internas",
            "Conversaciones con el agente y revisiones en tabla",
            "Otros expedientes del despacho",
          ].map((line) => (
            <li key={line}>
              <EyeOff aria-hidden="true" />
              {line}
            </li>
          ))}
        </ul>
        {published.map(({ name, version, source }) => {
          const notes = source?.notes?.length ?? 0;
          const current = (source?.versions?.length ?? 0) + 1;
          return notes ? (
            <p key={name} className="mx-warning">
              <TriangleAlert aria-hidden="true" />
              <span>
                {name} tiene {notes}{" "}
                {notes === 1 ? "nota interna" : "notas internas"} en v{current}.
                No salen: solo se entrega la copia publicada v{version}.
              </span>
            </p>
          ) : null;
        })}
        <ul className="mx-links">
          {shares.map((s) => {
            const [status, label] = states[shareState(s, today)];
            return (
              <li key={s.id}>
                <span>
                  <b>
                    {s.sentAt ? (
                      <a href={`/cases/${matter.id}/requests/${s.id}`}>
                        {s.name}
                      </a>
                    ) : (
                      s.name
                    )}
                  </b>
                  <small>{s.text}</small>
                </span>
                <StatusChip status={status} label={label} />
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mx-people">
        <h3>Quién tiene acceso</h3>
        <ul>
          {(
            [
              [matter.owner, "Responsable"],
              ...(matter.team ?? []).map((n) => [n, "Puede editar"]),
              ...(matter.readers ?? []).map((n) => [n, "Puede leer"]),
              [contact, "Solo lo compartido, por enlace"],
            ] as [string | undefined, string][]
          ).map(([name, role]) =>
            name ? (
              <li key={name}>
                <Avatar name={name} decorative />
                <span>{name}</span>
                <small>{role}</small>
              </li>
            ) : null,
          )}
        </ul>
      </div>
      <div className="mx-share-foot">
        <Button variant="ghost" onClick={onAccess}>
          Administrar acceso
        </Button>
        <Button variant="primary" icon={Plus} onClick={onNew}>
          Nueva solicitud
        </Button>
      </div>
    </>
  );
}

/** The summary of the phone: what waits, the open request and recent files. */
export function PhoneSummary({
  steps,
  request,
  docs,
  today,
  onStep,
  onDoc,
}: {
  steps: NextStep[];
  request?: ShareLink;
  docs: Document[];
  today: string;
  onStep: (step: NextStep) => void;
  onDoc: (doc: Document) => void;
}) {
  return (
    <div className="mx-phone">
      <h2>Qué sigue</h2>
      <ul>
        {steps.slice(0, 3).map((step) => (
          <li key={step.title}>
            <button type="button" onClick={() => onStep(step)}>
              <span>
                <b>{step.title}</b>
                <small>{step.detail}</small>
              </span>
              <span
                className="mx-due"
                data-tone={when(step, today)[1] || undefined}
              >
                {!step.due
                  ? "Sin fecha"
                  : step.due === today
                    ? "Hoy"
                    : date(step.due, false)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {request && (
        <>
          <h2>Solicitud al cliente</h2>
          <ul>
            <li className="mx-request">
              <b>
                {[request.recipient, request.summary]
                  .filter(Boolean)
                  .join(" · ") || request.name}
              </b>
              <small>{request.text}</small>
            </li>
          </ul>
        </>
      )}
      {docs.length > 0 && (
        <>
          <h2>Documentos recientes</h2>
          <ul>
            {docs
              .toSorted((a, b) => b.at - a.at)
              .slice(0, 1)
              .map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    className="mx-phone-doc"
                    onClick={() => onDoc(d)}
                  >
                    <span className="mx-ext">{extension(d.name)}</span>
                    <span>
                      <b>{d.name.replace(/\.\w+$/, "")}</b>
                      <small>
                        {[
                          "v" + ((d.versions?.length ?? 0) + 1),
                          d.note,
                          date(dayOf(d.at)),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </>
      )}
    </div>
  );
}

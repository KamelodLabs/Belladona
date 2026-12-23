/** Documents, work, agenda and activity of one matter. */
import {
  ChevronDown,
  ChevronRight,
  Folder as FolderIcon,
  MessageCircle,
  Table2,
} from "lucide-react";
import { useState } from "react";
import type {
  Chat,
  Document,
  Event,
  Folder,
  Review,
  Task,
} from "../../contracts";
import { Avatar, Checkbox, StatusChip, Tag } from "@/shared/ui";
import { Chips } from "./chips";
import { workMeta } from "./matter";
import { clock, date, dayOf, daysFrom, moment } from "./model";
import { rove } from "./rows";

export function Pills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [key: T, text: string, count?: number][];
  onChange: (key: T) => void;
}) {
  return (
    <div className="mx-pills" role="group" aria-label={label}>
      {options.map(([key, text, count]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
        >
          {text}
          {count !== undefined && <small>{count}</small>}
        </button>
      ))}
    </div>
  );
}

const reviewStates = {
  verified: ["verified", "Verificada"],
  review: ["review", "Por revisar"],
  no_text: ["issue", "Sin texto"],
  unverified: ["unverified", "Sin verificar"],
} as const;

export const extension = (name: string) =>
  (/\.(\w+)$/.exec(name)?.[1] ?? "doc").toUpperCase();

export function DocumentsTable({
  folders,
  docs,
  selected,
  onSelected,
  onOpen,
  onDrop,
  readOnly,
  openFolder,
}: {
  folders: Folder[];
  docs: Document[];
  selected: string[];
  onSelected: (ids: string[]) => void;
  onOpen: (doc: Document) => void;
  onDrop: (files: File[], folder?: string) => void;
  readOnly: boolean;
  /** Folder named by the address: the only one shown. */
  openFolder?: string;
}) {
  const [closed, close] = useState<string[]>([]);
  const shownFolders = openFolder
    ? folders.filter((f) => f.id === openFolder)
    : folders;
  const loose = openFolder
    ? []
    : docs.filter((d) => !folders.some((f) => f.id === d.parent));
  const drop = (folder?: string) => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!readOnly) onDrop(Array.from(e.dataTransfer.files), folder);
    },
  });
  const row = (d: Document) => {
    const checked = selected.includes(d.id);
    const state = d.review && reviewStates[d.review];
    return (
      <tr key={d.id} data-selected={checked || undefined}>
        <td>
          <Checkbox
            label={"Seleccionar " + d.name}
            hideLabel
            checked={checked}
            onChange={(e) =>
              onSelected(
                e.target.checked
                  ? [...selected, d.id]
                  : selected.filter((i) => i !== d.id),
              )
            }
          />
        </td>
        <td className="mx-name">
          <span className="mx-ext">{extension(d.name)}</span>
          <button type="button" data-row onClick={() => onOpen(d)}>
            {d.name}
          </button>
          {d.note && <small>{d.note}</small>}
        </td>
        <td>v{(d.versions?.length ?? 0) + 1}</td>
        <td>{state && <StatusChip status={state[0]} label={state[1]} />}</td>
        <td>{date(dayOf(d.at))}</td>
        <td>
          {d.owner && (
            <span className="mx-who">
              <Avatar name={d.owner} decorative />
              {d.owner}
            </span>
          )}
        </td>
      </tr>
    );
  };
  const total = docs.length;
  return (
    <div {...drop(openFolder)}>
      <table className="mx-table mx-docs" onKeyDown={rove}>
        <thead>
          <tr>
            <th>
              <Checkbox
                label="Seleccionar todos"
                hideLabel
                checked={total > 0 && selected.length === total}
                mixed={selected.length > 0 && selected.length < total}
                onChange={(e) =>
                  onSelected(e.target.checked ? docs.map((d) => d.id) : [])
                }
              />
            </th>
            <th>Nombre</th>
            <th>Versión</th>
            <th>Estado de revisión</th>
            <th>Modificado</th>
            <th>Autor</th>
          </tr>
        </thead>
        <tbody>
          {shownFolders.map((f) => {
            const own = docs.filter((d) => d.parent === f.id);
            const open = !closed.includes(f.id);
            return [
              <tr key={f.id} className="mx-group" {...drop(f.id)}>
                <td />
                <td colSpan={5}>
                  <button
                    type="button"
                    data-row
                    aria-expanded={open}
                    onClick={() =>
                      close(
                        open
                          ? [...closed, f.id]
                          : closed.filter((i) => i !== f.id),
                      )
                    }
                  >
                    {open ? (
                      <ChevronDown aria-hidden="true" />
                    ) : (
                      <ChevronRight aria-hidden="true" />
                    )}
                    <FolderIcon aria-hidden="true" />
                    <b>{f.name}</b>
                    <small>
                      {own.length} {own.length === 1 ? "archivo" : "archivos"}
                    </small>
                  </button>
                </td>
              </tr>,
              ...(open ? own.map(row) : []),
            ];
          })}
          {loose.map(row)}
        </tbody>
      </table>
      {total ? (
        <p className="mx-foot">
          {total} {total === 1 ? "archivo" : "archivos"}
          {folders.length > 0 &&
            ` en ${folders.length} ${folders.length === 1 ? "carpeta" : "carpetas"}`}
          {!readOnly && " · Arrastra archivos sobre una carpeta para subirlos"}
        </p>
      ) : null}
    </div>
  );
}

export function WorkList({
  work,
  today,
  onOpen,
}: {
  work: (Chat | Review)[];
  today: string;
  onOpen: (work: Chat | Review) => void;
}) {
  return (
    <table className="mx-table mx-worklist" onKeyDown={rove}>
      <thead>
        <tr>
          <th>Título</th>
          <th>Autor</th>
          <th>Fecha</th>
          <th>Estado de verificación</th>
        </tr>
      </thead>
      <tbody>
        {work
          .toSorted((a, b) => b.at - a.at)
          .map((w) => {
            const Icon = w.kind === "chat" ? MessageCircle : Table2;
            return (
              <tr key={w.id} onClick={() => onOpen(w)}>
                <td>
                  <Icon aria-hidden="true" />
                  <button type="button" data-row>
                    <b>{w.name}</b>
                    <small>
                      {[workMeta(w), w.detail].filter(Boolean).join(" · ")}
                    </small>
                  </button>
                </td>
                <td>
                  {w.owner && (
                    <span className="mx-who">
                      <Avatar name={w.owner} decorative />
                      {w.owner}
                    </span>
                  )}
                </td>
                <td>{moment(w.at, today)}</td>
                <td>
                  <Chips work={w} />
                </td>
              </tr>
            );
          })}
      </tbody>
    </table>
  );
}

/** Days left to Sunday, so `Esta semana` ends with the calendar week. */
const weekEnd = (today: string) =>
  (7 - new Date(today + "T12:00").getDay()) % 7;

export function AgendaList({
  tasks,
  today,
  readOnly,
  onOpen,
  onDone,
}: {
  tasks: Task[];
  today: string;
  readOnly: boolean;
  onOpen: (task: Task) => void;
  onDone: (task: Task) => void;
}) {
  const open = tasks
    .filter((t) => t.status !== "Hecha")
    .toSorted((a, b) => (a.date ?? "z").localeCompare(b.date ?? "z"));
  const away = (t: Task) => (t.date ? daysFrom(t.date, today) : Infinity);
  const groups = [
    ["Vencidos", open.filter((t) => away(t) < 0), "issue"],
    [
      "Esta semana",
      open.filter((t) => away(t) >= 0 && away(t) <= weekEnd(today)),
      "review",
    ],
    ["Próximos", open.filter((t) => away(t) > weekEnd(today)), ""],
  ] as const;
  return (
    <>
      <table className="mx-table mx-agenda" onKeyDown={rove}>
        <thead>
          <tr>
            <th aria-label="Hecha" />
            <th>Plazo o tarea</th>
            <th>Tipo</th>
            <th>Responsable</th>
            <th>Fecha</th>
            <th>Confirmación</th>
          </tr>
        </thead>
        {groups.map(([title, rows, tone]) =>
          rows.length ? (
            <tbody key={title}>
              <tr className="mx-group" data-tone={tone || undefined}>
                <th colSpan={6} scope="rowgroup">
                  <span>{title}</span> <small>{rows.length}</small>
                </th>
              </tr>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Checkbox
                      label={"Marcar como hecha: " + t.name}
                      hideLabel
                      disabled={readOnly}
                      checked={false}
                      onChange={() => onDone(t)}
                    />
                  </td>
                  <td>
                    <button type="button" data-row onClick={() => onOpen(t)}>
                      <b>{t.name}</b>
                      <small>{t.text}</small>
                    </button>
                  </td>
                  <td>{t.tag && <Tag>{t.tag}</Tag>}</td>
                  <td>
                    {t.owner && (
                      <span className="mx-who">
                        <Avatar name={t.owner} decorative />
                        {t.owner.split(" ")[0]}
                      </span>
                    )}
                  </td>
                  <td className="mx-due" data-tone={tone || undefined}>
                    <b>{date(t.date)}</b>
                  </td>
                  <td>
                    {t.confirmed === false ? (
                      <StatusChip status="unverified" label="Sin confirmar" />
                    ) : (
                      <StatusChip status="verified" label="Confirmado" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          ) : null,
        )}
      </table>
      <p className="mx-foot">
        Los plazos sin confirmar no envían recordatorios al equipo hasta que
        alguien los confirme.
      </p>
    </>
  );
}

export function Activity({
  events,
  today,
}: {
  events: Event[];
  today: string;
}) {
  const days = new Map<string, Event[]>();
  for (const e of events.toSorted((a, b) => b.at - a.at)) {
    const day = dayOf(e.at);
    days.set(day, [...(days.get(day) ?? []), e]);
  }
  return (
    <div className="mx-activity">
      {[...days].map(([day, own]) => {
        const away = daysFrom(day, today);
        return (
          <section key={day}>
            <h2>
              {away === 0 ? "Hoy · " : away === -1 ? "Ayer · " : ""}
              {date(day)}
            </h2>
            <ol>
              {own.map((e) => (
                <li key={e.id}>
                  <time dateTime={new Date(e.at).toISOString()}>
                    {clock(e.at)}
                  </time>
                  {e.owner === "El agente" ? (
                    <span className="mx-agent" aria-hidden="true">
                      <MessageCircle />
                    </span>
                  ) : (
                    <Avatar name={e.owner ?? ""} decorative />
                  )}
                  <span>
                    <span>
                      <b>{e.owner}</b>{" "}
                      {e.verb ? (
                        <>
                          {e.verb} <b>{e.object}</b>
                        </>
                      ) : (
                        e.name
                      )}
                    </span>
                    {e.text && <small>{e.text}</small>}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      {!events.length && (
        <p className="mx-none">La actividad se registrará aquí.</p>
      )}
    </div>
  );
}

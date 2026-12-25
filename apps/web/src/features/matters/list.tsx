/** The list of matters, the clients view and the archive. */
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  X,
  ChevronDown,
  ChevronRight,
  Plus,
  SearchX,
} from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { Client, Matter, Task } from "../../contracts";
import {
  Avatar,
  Button,
  EmptyState,
  FilterChip,
  Menu,
  MenuItem,
  SearchField,
  SegmentedControl,
  Tag,
} from "@/shared/ui";
import {
  amount,
  country,
  date,
  dayOf,
  dueNote,
  filterMatters,
  moment,
  nextDeadline,
  noResults,
  stagesOf,
  type Filters,
} from "./model";
import { rove } from "./rows";

export type ListView = "list" | "clients";

function Toolbar({
  view,
  onView,
  children,
  create,
}: {
  view: ListView;
  onView: (view: ListView) => void;
  children: React.ReactNode;
  create: React.ReactNode;
}) {
  return (
    <div className="mx-toolbar">
      <SegmentedControl
        label="Vista"
        value={view}
        options={[
          ["list", "Expedientes"],
          ["clients", "Clientes"],
        ]}
        onChange={(v) => onView(v as ListView)}
      />
      {children}
      <span className="mx-gap" />
      {create}
    </div>
  );
}

const chips = [
  ["area", "Área", "Todas"],
  ["place", "Jurisdicción", "Todas"],
  ["stage", "Etapa", "Todas"],
  ["owner", "Responsable", "Todos"],
] as const;

type Sort = "due" | "name";

export function MatterList({
  matters,
  tasks,
  clients,
  today,
  filters,
  onFilters,
  archived,
  readOnly,
  onView,
  onOpen,
  onCreate,
  onStage,
  onArchived,
}: {
  matters: Matter[];
  tasks: Task[];
  clients: Client[];
  today: string;
  filters: Filters;
  onFilters: (f: Filters) => void;
  archived: number;
  readOnly: boolean;
  onView: (view: ListView) => void;
  onOpen: (href: string) => void;
  onCreate: () => void;
  onStage: (matter: Matter, stage: string) => void;
  onArchived: () => void;
}) {
  const [[sort, reversed], order] = useState<[Sort, boolean]>(["due", false]);
  const client = (m: Matter) => clients.find((c) => c.id === m.client);
  const due = (m: Matter) => nextDeadline(m.id, tasks)?.date;
  const rows = filterMatters(matters, filters, (m) => {
    const c = client(m);
    return [c?.name, c?.legal, c?.email, c?.phone, c?.contact, c?.folio];
  }).toSorted((a, b) => {
    const by =
      sort === "name"
        ? a.name.localeCompare(b.name)
        : (due(a) ?? "z").localeCompare(due(b) ?? "z");
    return reversed ? -by : by;
  });
  const active = chips.filter(([key]) => filters[key].length);
  const filtered = !!(filters.q || active.length);
  const clear = () =>
    onFilters({ q: "", area: [], place: [], stage: [], owner: [] });
  const options = {
    // What the matters carry: the firm may have renamed an area.
    area: [...new Set(matters.map((m) => m.tag ?? "").filter(Boolean))],
    place: [...new Set(matters.map((m) => country(m.place)).filter(Boolean))],
    stage: [...new Set(matters.map((m) => m.status ?? "").filter(Boolean))],
    owner: [...new Set(matters.map((m) => m.owner ?? "").filter(Boolean))],
  };
  const create = (
    <Button
      variant="primary"
      icon={Plus}
      disabled={readOnly}
      onClick={onCreate}
    >
      Nuevo expediente
    </Button>
  );
  if (!matters.length && !archived)
    return (
      <div className="mx-page mx-center">
        <EmptyState
          icon={Briefcase}
          title="Aún no hay expedientes"
          variant="first-run"
          action={
            <Button
              variant="primary"
              icon={Plus}
              disabled={readOnly}
              onClick={onCreate}
            >
              Crear el primer expediente
            </Button>
          }
        >
          Cada expediente reúne sus documentos, conversaciones, plazos y lo
          compartido con el cliente.
        </EmptyState>
      </div>
    );
  const head = (label: string, key?: Sort, className?: string) => (
    <th
      className={className}
      aria-sort={
        key && sort === key
          ? reversed
            ? "descending"
            : "ascending"
          : undefined
      }
    >
      {key ? (
        <button
          type="button"
          onClick={() => order([key, sort === key && !reversed])}
        >
          {label}
          {sort === key &&
            (reversed ? (
              <ArrowDown aria-hidden="true" />
            ) : (
              <ArrowUp aria-hidden="true" />
            ))}
        </button>
      ) : (
        label
      )}
    </th>
  );
  return (
    <div className="mx-page mx-list">
      <Toolbar view="list" onView={onView} create={create}>
        <SearchField
          className="mx-search"
          label="Buscar"
          value={filters.q}
          set={(q) => onFilters({ ...filters, q })}
        />
        {chips.map(([key, label, all]) => (
          <FilterChip
            key={key}
            label={label}
            empty={all}
            options={options[key]}
            selected={filters[key]}
            set={(value) => onFilters({ ...filters, [key]: value })}
          />
        ))}
      </Toolbar>
      <div className="mx-scroll">
        <table className="mx-table mx-matters" onKeyDown={rove}>
          <thead>
            <tr>
              {head("Expediente", "name")}
              {head("Cliente")}
              {head("Área")}
              {head("Jurisdicción")}
              {head("Cuantía", undefined, "mx-end")}
              {head("Etapa")}
              {head("Próximo plazo", "due")}
              {head("Resp.")}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const next = due(m);
              const [note, tone] = next
                ? dueNote(next, today)
                : [
                    m.place?.startsWith("UE")
                      ? "Sin regla para este foro"
                      : "Sin plazos",
                    "",
                  ];
              return (
                <tr
                  key={m.id}
                  onClick={(e) => {
                    if (
                      !(e.target as Element).closest("a,button,[popover]") &&
                      !window.getSelection()?.toString()
                    )
                      onOpen("/cases/" + m.id);
                  }}
                >
                  <td>
                    <a data-row href={"/cases/" + m.id}>
                      {m.name}
                    </a>
                    <small>{m.folio}</small>
                  </td>
                  <td>{client(m)?.name ?? "—"}</td>
                  <td>{m.tag ?? "—"}</td>
                  <td>{m.place ?? "—"}</td>
                  <td className={m.value ? "mx-end mx-ink" : "mx-end"}>
                    {amount(m.value)}
                  </td>
                  <td>
                    <Menu
                      label={"Etapa de " + m.name}
                      trigger={(props) => (
                        <button
                          type="button"
                          className="mx-stagecell"
                          aria-label={`Etapa de ${m.name}: ${m.status}`}
                          disabled={readOnly}
                          {...props}
                        >
                          {m.status}
                          <ChevronDown aria-hidden="true" />
                        </button>
                      )}
                    >
                      {stagesOf(m.typeId, m.status).map((s) => (
                        <MenuItem
                          key={s}
                          selection="radio"
                          checked={s === m.status}
                          onClick={() => s !== m.status && onStage(m, s)}
                        >
                          {s}
                        </MenuItem>
                      ))}
                    </Menu>
                  </td>
                  <td className="mx-due" data-tone={tone || undefined}>
                    <b data-none={!next || undefined}>
                      {next ? date(next) : "—"}
                    </b>
                    <small>{note}</small>
                  </td>
                  <td>{m.owner && <Avatar name={m.owner} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!rows.length ? (
        <div className="mx-noresults">
          <EmptyState
            icon={SearchX}
            variant="no-results"
            title="Sin expedientes con estos filtros"
            action={<Button onClick={clear}>Quitar filtros</Button>}
          >
            {noResults(matters, filters)}
          </EmptyState>
        </div>
      ) : filtered ? (
        <>
          <p className="mx-foot">
            {rows.length} de {matters.length} expedientes
            {active.length > 0 &&
              " · filtro: " + active.map(([, label]) => label).join(", ")}
          </p>
          <Button variant="ghost" className="mx-clear" onClick={clear}>
            Quitar filtros
          </Button>
        </>
      ) : (
        <p className="mx-foot">
          {matters.length} expedientes activos · ordenados por{" "}
          {sort === "due" ? "próximo plazo" : "nombre"}
          {archived > 0 && (
            <>
              {" · "}
              <button type="button" onClick={onArchived}>
                Ver archivados ({archived})
              </button>
            </>
          )}
        </p>
      )}
    </div>
  );
}

export function ClientList({
  matters,
  tasks,
  clients,
  today,
  query,
  onQuery,
  expanded,
  readOnly,
  onView,
  onCreate,
  onEdit,
}: {
  matters: Matter[];
  tasks: Task[];
  clients: Client[];
  today: string;
  query: string;
  onQuery: (q: string) => void;
  /** Client open on arrival. */
  expanded?: string;
  readOnly: boolean;
  onView: (view: ListView) => void;
  onCreate: () => void;
  onEdit: (client: Client) => void;
}) {
  const [open, set] = useState(() => new Set(expanded ? [expanded] : []));
  const q = query.trim().toLowerCase();
  const rows = clients
    .filter((c) =>
      [c.name, c.legal, c.contact, c.email].join(" ").toLowerCase().includes(q),
    )
    .toSorted((a, b) => (b.lastContact ?? b.at) - (a.lastContact ?? a.at));
  const due = (m: Matter) => nextDeadline(m.id, tasks)?.date;
  return (
    <div className="mx-page mx-list">
      <Toolbar
        view="clients"
        onView={onView}
        create={
          <Button
            variant="primary"
            icon={Plus}
            disabled={readOnly}
            onClick={onCreate}
          >
            Nuevo cliente
          </Button>
        }
      >
        <SearchField
          className="mx-search mx-wide"
          label="Buscar cliente o contacto"
          value={query}
          set={onQuery}
        />
      </Toolbar>
      <div className="mx-scroll">
        <table className="mx-table mx-clients" onKeyDown={rove}>
          <thead>
            <tr>
              <th>Razón social</th>
              <th>Contacto principal</th>
              <th>Expedientes activos</th>
              <th>Último contacto</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const own = matters
                .filter((m) => m.client === c.id)
                .toSorted((a, b) =>
                  (due(a) ?? "z").localeCompare(due(b) ?? "z"),
                );
              const shown = open.has(c.id);
              const toggle = () =>
                set((was) => {
                  const next = new Set(was);
                  if (!next.delete(c.id)) next.add(c.id);
                  return next;
                });
              return [
                <tr
                  key={c.id}
                  className="mx-client"
                  data-open={shown || undefined}
                  onClick={(e) => {
                    if (!(e.target as Element).closest("a,button")) toggle();
                  }}
                >
                  <td>
                    <button
                      type="button"
                      data-row
                      className="mx-expand"
                      aria-expanded={shown}
                      onClick={toggle}
                    >
                      {shown ? (
                        <ChevronDown aria-hidden="true" />
                      ) : (
                        <ChevronRight aria-hidden="true" />
                      )}
                      <span>
                        {c.legal ?? c.name}
                        <small>{c.tag}</small>
                      </span>
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="mx-contact"
                      aria-label={"Editar " + c.name}
                      disabled={readOnly}
                      onClick={() => onEdit(c)}
                    >
                      {c.contact ?? c.name}
                      <small>{c.email ?? c.phone}</small>
                    </button>
                  </td>
                  <td className="mx-ink">{own.length}</td>
                  <td>
                    {c.lastContact
                      ? moment(c.lastContact, today)
                      : date(dayOf(c.at))}
                  </td>
                </tr>,
                shown && (
                  <tr key={c.id + "-matters"} className="mx-nested">
                    <td colSpan={4}>
                      <table className="mx-table">
                        <thead>
                          <tr>
                            <th>Expediente</th>
                            <th>Área</th>
                            <th>Etapa</th>
                            <th>Próximo plazo</th>
                            <th>Resp.</th>
                          </tr>
                        </thead>
                        <tbody>
                          {own.map((m) => {
                            const next = due(m);
                            const tone = next ? dueNote(next, today)[1] : "";
                            const days = next
                              ? dueNote(next, today)[0]
                                  .replace("Vence e", "e")
                                  .replace(/^E/, "e")
                              : "";
                            return (
                              <tr key={m.id}>
                                <td>
                                  <a data-row href={"/cases/" + m.id}>
                                    {m.name}
                                  </a>
                                </td>
                                <td>
                                  {m.tag && <Tag>{m.tag.split(" ")[0]!}</Tag>}
                                </td>
                                <td>{m.status}</td>
                                <td
                                  className="mx-due"
                                  data-tone={tone || undefined}
                                >
                                  {next
                                    ? `${date(next)} · ${tone === "issue" ? "vencido" : days}`
                                    : "Sin plazos"}
                                </td>
                                <td>{m.owner && <Avatar name={m.owner} />}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                ),
              ];
            })}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="mx-foot">Sin coincidencias</p>}
      <p className="mx-foot">
        {clients.length} clientes · {matters.filter((m) => m.client).length}{" "}
        expedientes activos
      </p>
    </div>
  );
}

/** Archiving is confirmed by a person; nothing is deleted. */
export function ArchiveConfirm({
  matter,
  onCancel,
  onConfirm,
}: {
  matter: Matter;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    const trigger = document.activeElement as HTMLElement | null;
    d.showModal();
    return () => {
      d.close();
      trigger?.focus?.({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="mx-confirm"
      role="alertdialog"
      aria-labelledby="mx-confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <h2 id="mx-confirm-title">Archivar «{matter.name}»</h2>
      <h3>Qué sucederá</h3>
      <ul>
        <li>
          <Check aria-hidden="true" />
          Sale de la lista activa y pasa a Archivados. Se puede restaurar.
        </li>
        <li>
          <Check aria-hidden="true" />
          Sus plazos pendientes dejan de avisar; queda registrado en la
          actividad.
        </li>
      </ul>
      <h3>Qué no sucederá</h3>
      <ul data-no>
        <li>
          <X aria-hidden="true" />
          No se elimina nada. El agente nunca archiva: lo confirma una persona.
        </li>
      </ul>
      <p>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button variant="primary" onClick={onConfirm}>
          Archivar expediente
        </Button>
      </p>
    </dialog>
  );
}

export function ArchiveList({
  matters,
  clients,
  readOnly,
  onRestore,
}: {
  matters: Matter[];
  clients: Client[];
  readOnly: boolean;
  onRestore: (matter: Matter) => void;
}) {
  return (
    <div className="mx-page mx-list">
      <p className="mx-intro">
        Los expedientes no se eliminan: se archivan. Conservan documentos,
        plazos cumplidos e historial, y se pueden restaurar en cualquier
        momento.
      </p>
      <div className="mx-scroll">
        <table className="mx-table mx-archive">
          <thead>
            <tr>
              <th>Expediente</th>
              <th>Cliente</th>
              <th>Archivado por</th>
              <th>Fecha</th>
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {matters
              .toSorted((a, b) => b.archived!.at - a.archived!.at)
              .map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.name}
                    {m.folio ? " · " + m.folio : ""}
                  </td>
                  <td>{clients.find((c) => c.id === m.client)?.name ?? "—"}</td>
                  <td>{m.archived!.by}</td>
                  <td>{date(dayOf(m.archived!.at))}</td>
                  <td>
                    <Button
                      size="compact"
                      disabled={readOnly}
                      aria-label={"Restaurar " + m.name}
                      onClick={() => onRestore(m)}
                    >
                      Restaurar
                    </Button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!matters.length && (
        <p className="mx-foot">No hay expedientes archivados.</p>
      )}
    </div>
  );
}

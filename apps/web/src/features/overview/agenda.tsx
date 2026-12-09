import { useState } from "react";
import styles from "./overview.module.css";
import type { DriveDocument } from "./drive";

export type AgendaEvent = {
  fecha: string;
  titulo: string;
  orden?: string;
  tipo?: "audiencia";
  critico?: boolean;
  source?: { document: DriveDocument; index: number; paragraph: number };
};

type AgendaProps = {
  hidden: boolean;
  cases: {
    id: string;
    numeroExpediente: string;
    titulo: string;
    terminos: AgendaEvent[];
  }[];
  openCase: (id: string, source?: AgendaEvent["source"]) => void;
};

const filters = [
  { id: "todos", label: "Todo" },
  { id: "criticos", label: "Críticos" },
  { id: "audiencias", label: "Audiencias" },
  { id: "terminos", label: "Términos" },
] as const;

const pageSize = 6;
const demoToday = "2026-12-01";
const dayMilliseconds = 86_400_000;
const baseWeek = Date.UTC(2026, 10, 30);
const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const dateLabel = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const fullDateLabel = new Intl.DateTimeFormat("es-MX", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const taskStages = ["Pendiente", "En curso", "Completada"] as const;
type TaskStage = (typeof taskStages)[number];

export function Agenda({ hidden, cases, openCase }: AgendaProps) {
  const [view, setView] = useState<"Calendario" | "Kanban">("Calendario");
  const [taskStatus, setTaskStatus] = useState<Record<string, TaskStage>>({});
  const [draggedTask, setDraggedTask] = useState<string | null>(null);
  const [dropStage, setDropStage] = useState<TaskStage | null>(null);
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("todos");
  const [page, setPage] = useState(0);
  const [weekOffset, setWeekOffset] = useState(0);
  const [scope, setScope] = useState("all");
  const weekDays = weekdays.map((weekday, index) => {
    const date = new Date(
      baseWeek + (weekOffset * 7 + index) * dayMilliseconds,
    );
    return { weekday, date, key: date.toISOString().slice(0, 10) };
  });
  const events = cases
    .flatMap((item) =>
      item.terminos.map((event, index) => ({
        item,
        event,
        key: `${item.id}:${index}`,
      })),
    )
    .sort((a, b) =>
      (a.event.orden ?? "\uffff").localeCompare(b.event.orden ?? "\uffff"),
    );
  const eventsByDay = new Map<string, { count: number; critical: boolean }>();
  for (const { event } of events) {
    const day = event.orden?.slice(0, 10);
    if (!day) continue;
    const previous = eventsByDay.get(day);
    eventsByDay.set(day, {
      count: (previous?.count ?? 0) + 1,
      critical: Boolean(previous?.critical || event.critico),
    });
  }
  const scopedEvents = events.filter(({ event }) => {
    if (scope === "all") return true;
    const day = event.orden?.slice(0, 10);
    return scope === "week"
      ? weekDays.some(({ key }) => key === day)
      : day === scope;
  });
  const counts = {
    todos: scopedEvents.length,
    criticos: scopedEvents.filter(({ event }) => event.critico).length,
    audiencias: scopedEvents.filter(({ event }) => event.tipo === "audiencia")
      .length,
    terminos: scopedEvents.filter(({ event }) => event.tipo !== "audiencia")
      .length,
  };
  const matching = scopedEvents.filter(
    ({ event }) =>
      filter === "todos" ||
      (filter === "criticos" && event.critico) ||
      (filter === "audiencias" && event.tipo === "audiencia") ||
      (filter === "terminos" && event.tipo !== "audiencia"),
  );
  const lastPage = Math.max(0, Math.ceil(matching.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  const start = currentPage * pageSize;
  const visible = matching.slice(start, start + pageSize);
  const selectedDay = weekDays.find(({ key }) => key === scope);

  function moveTask(key: string, stage: TaskStage) {
    setTaskStatus((previous) => ({ ...previous, [key]: stage }));
  }

  function eventTag(event: AgendaEvent) {
    return (
      <span
        className={`${styles.urgencyTag} ${event.critico ? styles.urgencyCritical : event.tipo === "audiencia" ? styles.urgencyHearing : ""}`}
      >
        {event.critico
          ? "Crítico"
          : event.tipo === "audiencia"
            ? "Audiencia"
            : "Término"}
      </span>
    );
  }

  function taskStageControl(key: string, title: string) {
    const stage = taskStatus[key] ?? "Pendiente";
    return (
      <select
        className={styles.agendaTaskStage}
        data-stage={stage}
        aria-label={`Estado de ${title}`}
        value={stage}
        onChange={(event) => moveTask(key, event.target.value as TaskStage)}
      >
        {taskStages.map((stage) => (
          <option key={stage}>{stage}</option>
        ))}
      </select>
    );
  }

  function changeWeek(offset: number) {
    setWeekOffset(offset);
    setScope("week");
    setPage(0);
  }

  return (
    <section
      hidden={hidden}
      className={styles.agendaWorkspace}
      aria-labelledby="agenda-heading"
    >
      <nav className={styles.workspaceTabs} aria-label="Vistas de Agenda">
        {(["Calendario", "Kanban"] as const).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={view === item}
            onClick={() => {
              setView(item);
              setScope("all");
              setPage(0);
            }}
          >
            {item}
          </button>
        ))}
      </nav>
      {view === "Calendario" && (
        <div className={styles.agendaCalendars}>
          <div
            className={styles.agendaWeek}
            aria-label="Calendario semanal"
            role="group"
          >
            <div className={styles.agendaWeekHeader}>
              <div className={styles.agendaWeekNav}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  aria-label="Semana anterior"
                  onClick={() => changeWeek(weekOffset - 1)}
                >
                  ←
                </button>
                <p aria-live="polite">
                  {dateLabel.format(weekDays[0].date)} –{" "}
                  {dateLabel.format(weekDays[6].date)}
                </p>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  aria-label="Semana siguiente"
                  onClick={() => changeWeek(weekOffset + 1)}
                >
                  →
                </button>
                <button
                  type="button"
                  className={styles.btnGhost}
                  onClick={() => changeWeek(0)}
                >
                  Esta semana
                </button>
              </div>
              <button
                type="button"
                className={styles.btnSecondary}
                aria-pressed={scope === "all"}
                onClick={() => {
                  setScope("all");
                  setPage(0);
                }}
              >
                Ver todos los días
              </button>
            </div>
            <div className={styles.agendaWeekDays}>
              {weekDays.map(({ weekday, date, key }) => {
                const activity = eventsByDay.get(key);
                const count = activity?.count ?? 0;
                return (
                  <button
                    key={key}
                    type="button"
                    className={styles.agendaDay}
                    aria-pressed={scope === key}
                    aria-current={key === demoToday ? "date" : undefined}
                    aria-label={`${fullDateLabel.format(date)}, ${count} ${count === 1 ? "tarea" : "tareas"}`}
                    onClick={() => {
                      setScope(scope === key ? "week" : key);
                      setPage(0);
                    }}
                  >
                    <span>{weekday}</span>
                    <strong>{date.getUTCDate()}</strong>
                    <span
                      className={styles.agendaDayCount}
                      data-critical={activity?.critical}
                      aria-hidden="true"
                    >
                      {count || "·"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <>
        <header className={styles.agendaToolbar}>
          <h2 id="agenda-heading">
            {view === "Kanban"
              ? "Tablero de tareas"
              : selectedDay
                ? `Tareas del ${dateLabel.format(selectedDay.date)}`
                : scope === "week"
                  ? "Tareas de la semana"
                  : "Tareas"}
          </h2>
          <div
            className={styles.agendaFilters}
            role="group"
            aria-label="Filtrar tareas"
          >
            {filters.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={styles.filterChip}
                aria-pressed={filter === id}
                onClick={() => {
                  setFilter(id);
                  setPage(0);
                }}
              >
                {label} <span>{counts[id]}</span>
              </button>
            ))}
          </div>
        </header>
        {view === "Kanban" ? (
          <div className={styles.agendaBoard}>
            {taskStages.map((stage) => {
              const tasks = matching.filter(
                ({ key }) => (taskStatus[key] ?? "Pendiente") === stage,
              );
              return (
                <section
                  key={stage}
                  data-drop={dropStage === stage}
                  onDragOver={(event) => {
                    if (!draggedTask) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDropStage(stage);
                  }}
                  onDragLeave={(event) => {
                    if (
                      !event.currentTarget.contains(
                        event.relatedTarget as Node | null,
                      )
                    )
                      setDropStage(null);
                  }}
                  onDrop={(event) => {
                    if (!draggedTask) return;
                    event.preventDefault();
                    moveTask(draggedTask, stage);
                    setDraggedTask(null);
                    setDropStage(null);
                  }}
                >
                  <h3 className={styles.agendaColumnTitle}>
                    <span aria-hidden="true" data-stage={stage} />
                    {stage}
                    <small>{tasks.length}</small>
                  </h3>
                  {tasks.map(({ key, item, event }) => (
                    <article key={key} data-dragging={draggedTask === key}>
                      <div className={styles.agendaCardHeading}>
                        <button
                          type="button"
                          className={styles.agendaTaskLink}
                          onClick={() => openCase(item.id, event.source)}
                        >
                          {event.titulo}
                        </button>
                        <span
                          className={styles.agendaDragHandle}
                          title="Arrastrar para cambiar el estado"
                          draggable
                          aria-hidden="true"
                          onDragStart={(drag) => {
                            drag.dataTransfer.setData("text/plain", key);
                            drag.dataTransfer.effectAllowed = "move";
                            const card = drag.currentTarget.closest("article");
                            if (card)
                              drag.dataTransfer.setDragImage(card, 16, 16);
                            setDraggedTask(key);
                          }}
                          onDragEnd={() => {
                            setDraggedTask(null);
                            setDropStage(null);
                          }}
                        >
                          ⠿
                        </span>
                      </div>
                      <small className={styles.agendaCardCase}>
                        {item.titulo}
                      </small>
                      <div className={styles.agendaCardMeta}>
                        <span>{event.fecha}</span>
                        <span>{item.numeroExpediente}</span>
                      </div>
                      <footer className={styles.agendaCardFooter}>
                        {eventTag(event)}
                      </footer>
                    </article>
                  ))}
                  {!tasks.length && (
                    <p className={styles.agendaColumnEmpty}>Sin tareas</p>
                  )}
                </section>
              );
            })}
          </div>
        ) : visible.length ? (
          <div className={styles.agendaTaskTable}>
            <table aria-label="Lista de tareas">
              <thead>
                <tr>
                  <th scope="col">Tarea</th>
                  <th scope="col">Fecha</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ key, item, event }) => (
                  <tr key={key}>
                    <td>
                      <button
                        type="button"
                        className={styles.agendaTaskLink}
                        onClick={() => openCase(item.id, event.source)}
                      >
                        {event.titulo}
                      </button>
                      <small>
                        {item.numeroExpediente} · {item.titulo}
                      </small>
                    </td>
                    <td data-label="Fecha">{event.fecha}</td>
                    <td data-label="Tipo">{eventTag(event)}</td>
                    <td data-label="Estado">
                      {taskStageControl(key, event.titulo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className={styles.agendaEmpty}>
            {scopedEvents.length
              ? "No hay tareas con este filtro."
              : "No hay tareas para las fechas seleccionadas."}
          </p>
        )}
        {view !== "Kanban" && lastPage > 0 && (
          <div className={styles.agendaPagination}>
            <span aria-live="polite">
              {start + 1}–{start + visible.length} de {matching.length}
            </span>
            <button
              type="button"
              className={styles.btnSecondary}
              disabled={currentPage === 0}
              onClick={() => setPage(currentPage - 1)}
            >
              Anterior
            </button>
            <button
              type="button"
              className={styles.btnSecondary}
              disabled={currentPage === lastPage}
              onClick={() => setPage(currentPage + 1)}
            >
              Siguiente
            </button>
          </div>
        )}
      </>
    </section>
  );
}

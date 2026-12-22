import { localZone, instants } from "./schedule";
import { useView } from "./view";
import {
  DndContext,
  useDraggable,
  useDroppable,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  pointerWithin,
  closestCenter,
} from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";
function Column({ id, children }: { id: string; children: ReactNode }) {
  const { isOver, setNodeRef } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={"stack lane" + (isOver ? " over" : "")}>
      {children}
    </div>
  );
}
function Card({
  id,
  name,
  enabled,
  children,
}: {
  id: string;
  name: string;
  enabled: boolean;
  children: ReactNode;
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    isDragging,
  } = useDraggable({ id, disabled: !enabled });
  return (
    <div
      ref={setNodeRef}
      className={"task panel" + (isDragging ? " dragging" : "")}
      style={
        transform
          ? {
              transform:
                "translate3d(" + transform.x + "px," + transform.y + "px,0)",
            }
          : undefined
      }
    >
      {enabled && (
        <button
          className="grip"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={"Mover " + name}
        >
          <GripVertical />
        </button>
      )}
      {children}
    </div>
  );
}
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  inspect,
  toast,
  useApp,
  open,
  update,
  visit,
  save,
  saveTogether,
} from "./store";
import { day, dateLabel, fold, row } from "./model";
import { Btn, Empty, Header, Find, Tabs } from "./ui";
const phases = ["Pendiente", "En curso", "Hecha"];
export function Calendar({ matter }: { matter?: string }) {
  const { get, list, p } = useApp();
  const writable = p.role !== "Lector";
  const [batch, setBatch] = useState(false);
  const [chosen, choose] = useState<string[]>([]);
  const [completed, restore] = useState<
    { id: string; status?: string; at: number }[]
  >([]);
  const [last, remember] = useState<{
    id: string;
    from: string;
    instant?: number;
    zone?: string;
    to: string;
    field: "status" | "date";
  }>();
  function transition(
    id: string,
    to: string,
    field: "status" | "date" = "status",
  ) {
    const from = get(id)?.[field];
    if (!writable || !from || from === to || get(id)?.trash) return;
    const t = get(id)!;
    const zone = t.zone || localZone();
    const choices = field === "date" ? instants(to, zone) : [];
    if (
      field === "date" &&
      (choices.length !== 1 ||
        list("task").some(
          (x) =>
            x.id !== id &&
            x.owner === t.owner &&
            x.status !== "Hecha" &&
            (x.instant ?? Date.parse(x.date!)) === choices[0],
        ))
    )
      return toast(
        "Hora inexistente, ambigua o en conflicto. Abre la tarea para ajustar la fecha.",
      );
    restore([]);
    remember({ id, from, to, field, instant: t.instant, zone: t.zone });
    update(
      id,
      {
        [field]: to,
        ...(field === "date" ? { instant: choices[0], zone } : {}),
      },
      field === "date" ? "Tarea reprogramada" : "Estado actualizado",
      true,
    );
  }
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: (e, { currentCoordinates: c }) => {
        const lanes = Array.from(
          document.querySelectorAll(".board .lane, .week .lane"),
        ).map((l) => l.getBoundingClientRect());
        if (lanes.length < 2) return;
        const vertical = lanes[0].left === lanes[1].left;
        const dir = ["ArrowRight", "ArrowDown"].includes(e.code)
          ? 1
          : ["ArrowLeft", "ArrowUp"].includes(e.code)
            ? -1
            : 0;
        if (!dir) return;
        e.preventDefault();
        const i = lanes.findIndex((r) =>
          vertical
            ? c.y >= r.top && c.y < r.bottom
            : c.x >= r.left && c.x < r.right,
        );
        const next = lanes[i + dir];
        if (i < 0 || !next) return c;
        return { x: next.left + 14, y: next.top + 48 };
      },
    }),
  );
  const [query, search] = useView<string>("search", "");
  const [period, periodSet] = useView<string>("period", "Todas");
  const [mode, set] = useView<string>("mode", "Lista"),
    [week, move] = useView<number>("week", 0),
    [tag, filter] = useView<string>("tag", "Todas");
  const lanes = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const strip = lanes.current;
    if (!strip || mode !== "Semana") return;
    const current = strip.querySelector(".lane:has(.primary)");
    strip.scrollLeft = current
      ? current.getBoundingClientRect().left -
        strip.getBoundingClientRect().left +
        strip.scrollLeft -
        (strip.clientWidth - current.clientWidth) / 2
      : 0;
  }, [mode, week]);
  const mon = week * 7 - ((new Date().getDay() + 6) % 7);
  const dates = Array.from({ length: 7 }, (_, i) => day(mon + i));
  const tasks = list("task")
    .filter(
      (t) =>
        (!matter || t.matter === matter) &&
        fold(
          [
            t.name,
            t.text,
            t.owner,
            get(t.matter)?.name,
            get(t.matter)?.folio,
          ].join(" "),
        ).includes(fold(query.trim())) &&
        (period === "Todas" ||
          (period === "Hechas"
            ? t.status === "Hecha"
            : period === "Hoy"
              ? t.date?.slice(0, 10) === day()
              : t.status !== "Hecha" &&
                (t.instant ?? Date.parse(t.date!)) < now ===
                  (period === "Vencidas"))) &&
        (tag === "Todas" || t.tag === tag || t.owner === tag),
    )
    .sort(
      (a, b) =>
        (a.instant ?? Date.parse(a.date!)) - (b.instant ?? Date.parse(b.date!)),
    );
  const [focusDay, focusDate] = useView<string>("dateFilter", "");
  const focused = mode === "Lista" && focusDay;
  const listed = focused
    ? tasks.filter((t) => t.date?.slice(0, 10) === focused)
    : tasks;
  const eligible = listed.filter(
    (t) => t.status !== "Hecha" && mode === "Lista" && writable,
  );
  const selected = eligible.filter((t) => chosen.includes(t.id));
  const recoverable = completed.filter((snapshot) => {
    const live = get(snapshot.id);
    return (
      live && !live.trash && live.at === snapshot.at && live.status === "Hecha"
    );
  });
  const groups =
    mode === "Semana" ? dates : mode === "Kanban" ? phases : [mode];
  const content = (
    <div className="stack agenda">
      <div className="between">
        <Tabs as="div">
          {["Lista", "Semana", "Kanban"].map((m) => (
            <Btn
              key={m}
              aria-pressed={m === mode}
              className={m === mode ? "active" : ""}
              onClick={() => {
                choose([]);
                setBatch(false);
                set(m);
              }}
            >
              {m}
            </Btn>
          ))}
        </Tabs>
        <div className="flex">
          <Find
            hint="Buscar en agenda"
            value={query}
            set={(value) => {
              choose([]);
              search(value);
            }}
          />
          <select
            aria-label="Plazo y estado"
            value={period}
            onChange={(e) => {
              choose([]);
              focusDate("");
              periodSet(e.target.value);
              if (e.target.value === "Hoy") move(0);
            }}
          >
            {["Todas", "Hoy", "Próximas", "Vencidas", "Hechas"].map((x) => (
              <option key={x} value={x}>
                {x === "Todas" ? "Todos los plazos" : x}
              </option>
            ))}
          </select>
          {(query || tag !== "Todas" || period !== "Todas") && (
            <Btn
              onClick={() => {
                choose([]);
                search("");
                filter("Todas");
                focusDate("");
                periodSet("Todas");
              }}
            >
              Limpiar filtros
            </Btn>
          )}
          <select
            aria-label="Filtrar agenda"
            value={tag}
            onChange={(e) => {
              choose([]);
              filter(e.target.value);
            }}
          >
            {[
              "Todas",
              "Audiencia",
              "Término",
              "Tarea",
              ...list("member").map((d) => d.name),
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <Btn
            disabled={!writable}
            className="primary"
            onClick={() => open("edit", { kind: "task", matter })}
          >
            <Plus />
            Nueva tarea
          </Btn>
        </div>
      </div>
      {mode === "Lista" && (
        <nav className="dateRail" aria-label="Ir a un día de la agenda">
          {Array.from({ length: 7 }, (_, i) => day(i)).map((date, i) => {
            const items = tasks.filter((t) => t.date?.slice(0, 10) === date);
            return (
              <Btn
                key={date}
                aria-pressed={focusDay === date}
                title={dateLabel(date)}
                onClick={() => {
                  choose([]);
                  setBatch(false);
                  focusDate(focusDay === date ? "" : date);
                }}
              >
                <small>
                  {i
                    ? new Date(date + "T12:00").toLocaleDateString("es-MX", {
                        weekday: "short",
                      })
                    : "Hoy"}
                </small>
                <b>{Number(date.slice(-2))}</b>
                <small>{items.length ? items[0].date?.slice(11) : "—"}</small>
              </Btn>
            );
          })}
        </nav>
      )}
      {focused && (
        <div className="between">
          <b>
            {dateLabel(focused)} · {listed.length} compromisos
          </b>
          <Btn
            className="outline"
            onClick={() => {
              focusDate("");
              choose([]);
              setBatch(false);
            }}
          >
            Quitar día
          </Btn>
        </div>
      )}
      {writable && mode === "Lista" && (
        <div className="flex">
          {(eligible.length > 1 || batch) && (
            <Btn
              aria-pressed={batch}
              onClick={() => {
                choose([]);
                setBatch(!batch);
              }}
            >
              {batch ? "Cancelar selección" : "Seleccionar tareas"}
            </Btn>
          )}
          {batch && (
            <Btn
              disabled={!selected.length}
              onClick={() => {
                if (!selected.length) return;
                const timestamp = saveTogether(
                  selected.map((item) => ({
                    item: { ...item, status: "Hecha" },
                    event: "Tarea completada",
                  })),
                  true,
                );
                if (timestamp) {
                  restore(
                    selected.map((item) => ({
                      id: item.id,
                      status: item.status,
                      at: timestamp,
                    })),
                  );
                  remember(undefined);
                  choose([]);
                  setBatch(false);
                }
              }}
            >
              Completar seleccionadas ({selected.length})
            </Btn>
          )}
        </div>
      )}
      {writable && recoverable.length > 0 && (
        <div role="status" className="panel between">
          Tareas completadas sin cambios posteriores: {recoverable.length}
          <Btn
            onClick={() => {
              saveTogether(
                recoverable.flatMap((t) => {
                  const task = get(t.id);
                  return task?.kind === "task"
                    ? [
                        {
                          item: { ...task, status: t.status },
                          event: "Tarea reabierta",
                        },
                      ]
                    : [];
                }),
              );
              restore([]);
            }}
          >
            Deshacer
          </Btn>
        </div>
      )}
      {mode === "Lista" &&
        p.role !== "Lector" &&
        !query &&
        tag === "Todas" &&
        period === "Todas" && (
          <form
            className="quickTask"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = new FormData(form);
              const name = String(data.get("task")).trim();
              if (!name) return;
              const zone = localZone();
              const choices = instants(String(data.get("due")), zone);
              if (choices.length !== 1)
                return toast(
                  "Hora no válida o repetida. Usa Nueva tarea para elegir la zona.",
                );
              save(
                row("task", name, {
                  matter,
                  date: String(data.get("due")),
                  zone,
                  instant: choices[0],
                  owner: p.name,
                  tag: "Tarea",
                  status: "Pendiente",
                }),
                "Tarea creada",
              );
              form.reset();
              form.querySelector("input")?.focus();
            }}
          >
            <input
              aria-label="Título de tarea rápida"
              name="task"
              placeholder="+ Añadir tarea y pulsar Intro"
              required
            />
            <input
              aria-label="Vencimiento de tarea rápida"
              name="due"
              type="datetime-local"
              key={focusDay}
              defaultValue={(focusDay || day(1)) + "T09:00"}
              required
            />
            <Btn label="Añadir tarea rápida" type="submit">
              <Plus />
            </Btn>
          </form>
        )}
      {mode === "Semana" && (
        <div className="between">
          <Btn label="Semana anterior" onClick={() => move(week - 1)}>
            <ChevronLeft />
          </Btn>
          <Btn
            onClick={() => {
              move(0);
              lanes.current
                ?.querySelector(".lane:has(.primary)")
                ?.scrollIntoView({ block: "nearest", inline: "center" });
            }}
          >
            {dateLabel(dates[0])} — {dateLabel(dates[6])} · Hoy
          </Btn>
          <Btn label="Semana siguiente" onClick={() => move(week + 1)}>
            <ChevronRight />
          </Btn>
        </div>
      )}
      {writable &&
        last &&
        !get(last.id)?.trash &&
        get(last.id)?.[last.field] === last.to && (
          <div className="panel between" role="status">
            <span>
              {get(last.id)?.name} ·{" "}
              {last.field === "date"
                ? dateLabel(last.to) + " · " + last.to.slice(11)
                : last.to}
            </span>
            <Btn
              className="outline"
              onClick={() => {
                update(
                  last.id,
                  {
                    [last.field]: last.from,
                    ...(last.field === "date"
                      ? { instant: last.instant, zone: last.zone }
                      : {}),
                  },
                  "Cambio deshecho",
                );
                remember(undefined);
              }}
            >
              Deshacer
            </Btn>
          </div>
        )}
      <DndContext
        sensors={sensors}
        collisionDetection={(args) =>
          args.pointerCoordinates ? pointerWithin(args) : closestCenter(args)
        }
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Pulsa espacio, usa las flechas izquierda y derecha y confirma con espacio. Escape cancela.",
          },
          announcements: {
            onDragStart: ({ active }) =>
              "Moviendo " + get(String(active.id))?.name,
            onDragOver: ({ over }) => String(over?.id || ""),
            onDragEnd: ({ over }) =>
              over ? "Destino " + over.id : "Sin cambios",
            onDragCancel: () => "Movimiento cancelado",
          },
        }}
        onDragEnd={({ active, over }) => {
          const id = String(active.id),
            status = String(over?.id);
          const date = get(id)?.date;
          if (mode === "Semana" && date && dates.includes(status))
            transition(id, status + date.slice(10), "date");
          if (
            mode === "Kanban" &&
            phases.includes(status) &&
            get(id)?.status !== status
          )
            transition(id, status);
        }}
      >
        <div
          ref={lanes}
          className={
            mode === "Kanban"
              ? "board"
              : mode === "Semana"
                ? "week"
                : "stack rows"
          }
        >
          {groups.map((g) => {
            const rows = listed.filter((d) => {
              const date = d.date!.slice(0, 10);
              if (mode === "Semana") return date === g;
              if (mode === "Kanban") return d.status === g;
              return true;
            });
            return (
              <Column key={g} id={g}>
                {mode === "Semana" ? (
                  <Btn
                    disabled={!writable}
                    className={g === day() ? "primary" : "outline"}
                    onClick={() =>
                      open("edit", { kind: "task", matter, text: g + "T12:00" })
                    }
                  >
                    {new Date(g + "T12:00").toLocaleDateString("es-MX", {
                      weekday: "short",
                      day: "numeric",
                    })}{" "}
                    +
                  </Btn>
                ) : (
                  <h3>
                    {mode === "Lista" ? "Tareas" : g} · {rows.length}
                  </h3>
                )}
                {!rows.length && mode !== "Semana" && (
                  <Empty
                    filtered={
                      !!(query || tag !== "Todas" || period !== "Todas")
                    }
                    title="Sin tareas"
                    hint="Las tareas con fecha aparecerán en esta vista."
                  />
                )}
                {rows.map((t) => (
                  <Card
                    key={t.id}
                    id={t.id}
                    name={t.name}
                    enabled={mode !== "Lista" && p.role !== "Lector"}
                  >
                    {batch && eligible.includes(t) && (
                      <input
                        type="checkbox"
                        aria-label={"Seleccionar " + t.name}
                        checked={chosen.includes(t.id)}
                        onChange={(e) =>
                          choose(
                            e.target.checked
                              ? [...selected.map((i) => i.id), t.id]
                              : chosen.filter((id) => id !== t.id),
                          )
                        }
                      />
                    )}
                    <div>
                      <Btn className="start" onClick={() => visit(t)}>
                        <b>{t.name}</b>
                      </Btn>
                      {t.matter && (
                        <Btn
                          className="caseRef"
                          onClick={() => inspect("case", t.matter)}
                        >
                          {get(t.matter)?.name}
                        </Btn>
                      )}
                    </div>
                    <span
                      className={
                        (t.instant ?? Date.parse(t.date!)) < now &&
                        t.status !== "Hecha"
                          ? "danger"
                          : ""
                      }
                    >
                      {mode !== "Semana" && dateLabel(t.date) + " · "}
                      {t.date?.slice(11)}
                    </span>
                    <small>
                      {t.tag} · {t.owner} {t.zone && " · " + t.zone}{" "}
                      {t.frequency && " · " + t.frequency}
                    </small>
                    {writable && t.date && (
                      <details>
                        <summary>Reprogramar</summary>
                        <form
                          className="stack"
                          key={t.date}
                          onSubmit={(e) => {
                            e.preventDefault();
                            const form = e.currentTarget;
                            const value = String(new FormData(form).get("day"));
                            transition(t.id, value + t.date!.slice(10), "date");
                            form.closest("details")!.open = false;
                          }}
                        >
                          <label>
                            Nueva fecha
                            <input
                              name="day"
                              required
                              type="date"
                              defaultValue={t.date.slice(0, 10)}
                            />
                          </label>
                          <small>
                            Se conserva la hora de {t.zone || localZone()}.
                          </small>
                          <button className="outline">Aplicar fecha</button>
                        </form>
                      </details>
                    )}
                    <select
                      disabled={!writable}
                      aria-label={"Estado de " + t.name}
                      value={t.status}
                      onChange={(e) => transition(t.id, e.target.value)}
                    >
                      {phases.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </Card>
                ))}
              </Column>
            );
          })}
        </div>
      </DndContext>
    </div>
  );
  return matter ? (
    content
  ) : (
    <>
      <Header title="Agenda" />
      <section>{content}</section>
    </>
  );
}

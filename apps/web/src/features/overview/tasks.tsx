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
import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { inspect, useApp, open, update, visit } from "./store";
import { day, dateLabel } from "./model";
import { Btn, Empty, Header } from "./ui";
const phases = ["Pendiente", "En curso", "Hecha"];
export function Calendar({ matter }: { matter?: string }) {
  const { get, list, p } = useApp();
  const [last, remember] = useState<{ id: string; from: string; to: string }>();
  function transition(id: string, to: string) {
    const from = get(id)?.status;
    if (from && from !== to && p.role !== "Lector") remember({ id, from, to });
    update(id, { status: to }, "Estado actualizado", true);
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
        const lanes = Array.from(document.querySelectorAll(".board .lane")).map(
          (l) => l.getBoundingClientRect(),
        );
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
  const [period, periodSet] = useState("Todas");
  const [mode, set] = useState("Lista"),
    [week, move] = useState(0),
    [tag, filter] = useState("Todas");
  const mon = week * 7 - ((new Date().getDay() + 6) % 7);
  const dates = Array.from({ length: 7 }, (_, i) => day(mon + i));
  const tasks = list("task")
    .filter(
      (t) =>
        (!matter || t.matter === matter) &&
        (period === "Todas" ||
          (period === "Hechas"
            ? t.status === "Hecha"
            : period === "Hoy"
              ? t.date?.slice(0, 10) === day()
              : t.status !== "Hecha" &&
                new Date(t.date!).getTime() < now ===
                  (period === "Vencidas"))) &&
        (tag === "Todas" || t.tag === tag || t.owner === tag),
    )
    .sort((a, b) => a.date!.localeCompare(b.date!));
  const groups =
    mode === "Semana" ? dates : mode === "Kanban" ? phases : [mode];
  const content = (
    <div className="stack">
      <div className="between">
        <div className="tabs">
          {["Lista", "Semana", "Kanban"].map((m) => (
            <Btn
              key={m}
              aria-pressed={m === mode}
              className={m === mode ? "active" : ""}
              onClick={() => set(m)}
            >
              {m}
            </Btn>
          ))}
        </div>
        <div className="flex">
          <select
            aria-label="Plazo y estado"
            value={period}
            onChange={(e) => periodSet(e.target.value)}
          >
            {["Todas", "Hoy", "Próximas", "Vencidas", "Hechas"].map((x) => (
              <option key={x} value={x}>
                {x === "Todas" ? "Todos los plazos" : x}
              </option>
            ))}
          </select>
          {(tag !== "Todas" || period !== "Todas") && (
            <Btn
              onClick={() => {
                filter("Todas");
                periodSet("Todas");
              }}
            >
              Limpiar filtros
            </Btn>
          )}
          <select
            aria-label="Filtrar agenda"
            value={tag}
            onChange={(e) => filter(e.target.value)}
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
            className="primary"
            onClick={() => open("edit", { kind: "task", matter })}
          >
            <Plus />
            Nueva tarea
          </Btn>
        </div>
      </div>
      {mode === "Semana" && (
        <div className="between">
          <Btn label="Semana anterior" onClick={() => move(week - 1)}>
            <ChevronLeft />
          </Btn>
          <Btn onClick={() => move(0)}>
            {dateLabel(dates[0])} — {dateLabel(dates[6])} · Hoy
          </Btn>
          <Btn label="Semana siguiente" onClick={() => move(week + 1)}>
            <ChevronRight />
          </Btn>
        </div>
      )}
      {last && get(last.id)?.status === last.to && (
        <div className="panel between" role="status">
          <span>
            {get(last.id)?.name} · {last.to}
          </span>
          <Btn
            className="outline"
            onClick={() => {
              update(last.id, { status: last.from }, "Cambio deshecho");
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
          if (
            mode === "Kanban" &&
            phases.includes(status) &&
            get(id)?.status !== status
          )
            transition(id, status);
        }}
      >
        <div
          className={
            mode === "Kanban" ? "board" : mode === "Semana" ? "week" : "stack"
          }
        >
          {groups.map((g) => {
            const rows = tasks.filter((d) => {
              const date = d.date!.slice(0, 10);
              if (mode === "Semana") return date === g;
              if (mode === "Kanban") return d.status === g;
              return true;
            });
            return (
              <Column key={g} id={g}>
                {mode === "Semana" ? (
                  <Btn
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
                {!rows.length && mode !== "Semana" && <Empty>Sin tareas</Empty>}
                {rows.map((t) => (
                  <Card
                    key={t.id}
                    id={t.id}
                    name={t.name}
                    enabled={mode === "Kanban"}
                  >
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
                        day() >= t.date!.slice(0, 10) && t.status !== "Hecha"
                          ? "danger"
                          : ""
                      }
                    >
                      {dateLabel(t.date)} · {t.date?.slice(11)}
                    </span>
                    <small>
                      {t.tag} · {t.owner}
                    </small>
                    <select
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

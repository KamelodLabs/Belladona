import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useApp, open, update, visit } from "./store";
import { day, dateLabel } from "./model";
import { A, Btn, Empty, Header } from "./ui";
const phases = ["Pendiente", "En curso", "Hecha"];
export function Calendar({ matter }: { matter?: string }) {
  const { get, list } = useApp();
  const [mode, set] = useState("Próximas"),
    [week, move] = useState(0),
    [tag, filter] = useState("Todas");
  const mon = week * 7 - ((new Date().getDay() + 6) % 7);
  const dates = Array.from({ length: 7 }, (_, i) => day(mon + i));
  const tasks = list("task")
    .filter(
      (t) =>
        (!matter || t.matter === matter) &&
        (tag === "Todas" || t.tag === tag || t.owner === tag),
    )
    .sort((a, b) => a.date!.localeCompare(b.date!));
  const groups =
    mode === "Semana" ? dates : mode === "Kanban" ? phases : [mode];
  const content = (
    <div className="stack">
      <div className="between">
        <div className="tabs">
          {["Próximas", "Hoy", "Semana", "Kanban", "Vencidas", "Hechas"].map(
            (m) => (
              <Btn
                key={m}
                className={m === mode ? "active" : ""}
                onClick={() => set(m)}
              >
                {m}
              </Btn>
            ),
          )}
        </div>
        <div className="flex">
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
            if (mode === "Hechas") return d.status === "Hecha";
            if (mode === "Hoy") return date === day();
            return (
              d.status !== "Hecha" &&
              new Date(d.date!).getTime() < Date.now() === (mode === "Vencidas")
            );
          });
          return (
            <div
              key={g}
              className="stack"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const id = e.dataTransfer.getData("task");
                const d = get(id);
                if (d?.kind === "task" && mode === "Kanban")
                  update(id, { status: g }, "Tarea movida");
              }}
            >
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
                  {g} · {rows.length}
                </h3>
              )}
              {!rows.length && mode !== "Semana" && <Empty>Sin tareas</Empty>}
              {rows.map((t) => (
                <div
                  className="task panel"
                  key={t.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("task", t.id)}
                >
                  <div>
                    <Btn className="start" onClick={() => visit(t)}>
                      <b>{t.name}</b>
                    </Btn>
                    {t.matter && (
                      <A to={"/cases/" + t.matter}>{get(t.matter)?.name}</A>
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
                    onChange={(e) =>
                      update(
                        t.id,
                        { status: e.target.value },
                        "Estado actualizado",
                      )
                    }
                  >
                    {phases.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          );
        })}
      </div>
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

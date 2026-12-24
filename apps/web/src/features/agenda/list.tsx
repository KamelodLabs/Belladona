import { Briefcase, TriangleAlert } from "lucide-react";
import type { Task } from "../../contracts";
import { Avatar } from "@/shared/ui";
import { rove } from "../matters";
import { dayMonth, shortDay, when, type Group } from "./model";
import { Confirmation, Source, TypeIcon } from "./parts";

export type Names = (task: Task) => string | undefined;

function Time({
  task,
  group,
  zone,
}: {
  task: Task;
  group: Group["key"];
  zone: string;
}) {
  const w = when(task, zone);
  if (!w.day) return <span className="ag-time">Sin fecha</span>;
  const near = group === "today" || group === "tomorrow";
  const main = near
    ? (w.time ?? "todo el día")
    : shortDay(w.day).replace(
        group === "overdue" ? "" : " " + dayMonth(w.day).split(" ")[1],
        "",
      ) + (w.time ? " · " + w.time : "");
  return (
    <span className="ag-time" data-overdue={group === "overdue" || undefined}>
      <span>
        {main}
        {w.away && near && " CDMX"}
      </span>
      {w.away && (
        <small>
          {w.away.time} {w.away.city}
        </small>
      )}
      {group === "overdue" && <span className="visually-hidden">Vencido</span>}
    </span>
  );
}

export function AgendaRows({
  groups,
  zone,
  selected,
  matter,
  onOpen,
}: {
  groups: Group[];
  zone: string;
  selected?: string;
  matter: Names;
  onOpen: (task: Task) => void;
}) {
  return (
    <div className="ag-list" onKeyDown={rove}>
      {groups.map((g) => (
        <section key={g.key} aria-labelledby={"ag-" + g.key} data-group={g.key}>
          <h2 id={"ag-" + g.key}>
            {g.key === "overdue" && <TriangleAlert aria-hidden="true" />}
            {g.title}
            <small>{g.note}</small>
          </h2>
          <ul>
            {g.tasks.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  data-row
                  data-id={t.id}
                  data-day={when(t, zone).day}
                  aria-current={t.id === selected || undefined}
                  onClick={() => onOpen(t)}
                >
                  <Time task={t} group={g.key} zone={zone} />
                  <span className="ag-type">
                    <span>
                      <TypeIcon tag={t.tag} />
                      {t.tag ?? "Tarea"}
                    </span>
                    <small>{t.deadline?.place}</small>
                  </span>
                  <span className="ag-subject">
                    <b>{t.name}</b>
                    <span>
                      {matter(t) && (
                        <span className="ag-matter">
                          <Briefcase aria-hidden="true" />
                          {matter(t)}
                        </span>
                      )}
                      <Source task={t} />
                    </span>
                  </span>
                  <Confirmation task={t} />
                  {t.owner ? <Avatar name={t.owner} /> : <span />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** One list by day, from today; what is overdue sits above it. */
export function PhoneList({
  tasks,
  today,
  zone,
  context,
  onOpen,
}: {
  tasks: Task[];
  today: string;
  zone: string;
  context: Names;
  onOpen: (task: Task) => void;
}) {
  const rows = tasks
    .filter((t) => t.status !== "Hecha")
    .map((t) => ({ t, ...when(t, zone) }))
    .filter((x) => x.day)
    .sort((a, b) =>
      (a.day! + (a.time ?? "")).localeCompare(b.day! + (b.time ?? "")),
    );
  const days = [...new Set(rows.map((x) => x.day!))];
  return (
    <div className="ag-phone" onKeyDown={rove}>
      {days.map((day) => (
        <section key={day} data-today={day === today || undefined}>
          <h2 data-past={day < today || undefined}>
            {day === today
              ? "Hoy · " + shortDay(day)
              : day < today
                ? "Vencido · " + shortDay(day)
                : shortDay(day)}
          </h2>
          <ul>
            {rows
              .filter((x) => x.day === day)
              .map(({ t, time, away }) => (
                <li key={t.id}>
                  <button type="button" data-row onClick={() => onOpen(t)}>
                    <b>{time ?? "Día"}</b>
                    <span>
                      <span>{t.deadline?.display?.phone ?? t.name}</span>
                      <small>
                        {[
                          context(t),
                          away && away.time + " " + away.city,
                          t.confirmed === false && "sin confirmar",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

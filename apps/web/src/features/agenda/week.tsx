/** Seven days, all-day dates above the hours (`f2toDv`). */
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import type { Task } from "../../contracts";
import { city, dayParts, shortDay, weekdays, when, type When } from "./model";
import { TypeIcon } from "./parts";

const hour = 48;
const tone = (t: Task) =>
  t.tag === "Audiencia"
    ? "hearing"
    : t.tag === "Venc. contractual"
      ? "contract"
      : t.tag === "Plazo procesal" || t.tag === "Término"
        ? "legal"
        : "task";
const shortType: Record<string, string> = {
  "Plazo procesal": "Plazo",
  "Venc. contractual": "Venc.",
};
const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

function Block({
  task,
  at,
  overdue,
  style,
  onOpen,
  zone,
}: {
  task: Task;
  at: When;
  overdue?: boolean;
  style?: CSSProperties;
  onOpen: (t: Task) => void;
  zone: string;
}) {
  const { display } = task.deadline ?? {};
  const label = shortType[task.tag ?? ""] ?? task.tag ?? "Tarea";
  const unconfirmed = task.confirmed === false;
  const title = display?.week ?? task.name;
  const compact = !!display?.minutes && display.minutes <= 30;
  const both = at.away && !display?.weekNote;
  return (
    <button
      type="button"
      className="ag-block"
      data-tone={tone(task)}
      data-unconfirmed={unconfirmed || undefined}
      data-compact={compact || undefined}
      style={style}
      title={task.name}
      onClick={() => onOpen(task)}
    >
      {!compact && (
        <b>
          <TypeIcon tag={task.tag} />
          {both
            ? `${at.time} ${city(zone)}`
            : [
                label,
                unconfirmed && !at.time && "sin conf.",
                overdue && "vencida",
                at.time?.replace(/^0/, ""),
              ]
                .filter(Boolean)
                .join(" · ")}
        </b>
      )}
      {both && (
        <span>
          {at.away!.time} {at.away!.city}
        </span>
      )}
      <span>
        {compact && <TypeIcon tag={task.tag} />}
        {title}
        {unconfirmed && at.time && " · sin conf."}
      </span>
      {display?.weekNote && <small>{display.weekNote}</small>}
    </button>
  );
}

function Slot({ id, top }: { id: string; top: number }) {
  const { setNodeRef } = useDroppable({ id });
  return <div ref={setNodeRef} className="ag-slot" style={{ top }} />;
}

function Unscheduled({
  task,
  matter,
  enabled,
  onOpen,
  onPlace,
}: {
  task: Task;
  matter?: string;
  enabled: boolean;
  onOpen: (t: Task) => void;
  onPlace: (t: Task, day: string, time: string) => void;
}) {
  const id = useId();
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } =
    useDraggable({ id: task.id, disabled: !enabled });
  return (
    <li ref={setNodeRef} data-dragging={isDragging || undefined}>
      {/* The grip drags; its menu does the same without a pointer. */}
      <button
        type="button"
        className="ag-grip"
        ref={setActivatorNodeRef}
        disabled={!enabled}
        {...attributes}
        {...listeners}
        aria-label={"Arrastrar " + task.name}
      >
        <GripVertical aria-hidden="true" />
      </button>
      <button type="button" className="ag-loose" onClick={() => onOpen(task)}>
        <b>{task.name}</b>
        <small>{matter}</small>
      </button>
      {enabled && (
        <>
          <button type="button" className="ag-reserve" popoverTarget={id}>
            Reservar hora…
          </button>
          <form
            id={id}
            popover="auto"
            className="ag-reserve-form"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              onPlace(task, String(data.get("day")), String(data.get("time")));
            }}
          >
            <label>
              Día
              <input className="ui-field-box" type="date" name="day" required />
            </label>
            <label>
              Hora
              <input
                className="ui-field-box"
                type="time"
                name="time"
                required
              />
            </label>
            <button type="submit" className="ui-btn ui-btn-primary">
              Reservar
            </button>
          </form>
        </>
      )}
    </li>
  );
}

export function Week({
  days,
  tasks,
  loose,
  today,
  now,
  zone,
  matter,
  enabled,
  onOpen,
  onPlace,
}: {
  days: string[];
  tasks: Task[];
  loose: Task[];
  today: string;
  /** Wall time of the reader, `HH:mm`. */
  now: string;
  zone: string;
  matter: (t: Task) => string | undefined;
  enabled: boolean;
  onOpen: (t: Task) => void;
  onPlace: (t: Task, day: string, time: string) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );
  const [drag, hold] = useState<{ task: Task; slot?: string }>();
  const events = tasks.map((task) => ({ task, at: when(task, zone) }));
  const timed = events.filter((e) => e.at.time && days.includes(e.at.day!));
  const from = Math.min(
    8,
    ...timed.map((e) => Math.floor(minutes(e.at.time!) / 60)),
  );
  const to = Math.max(
    20,
    ...timed.map((e) => Math.ceil(minutes(e.at.time!) / 60) + 1),
  );
  const y = (time: string) => ((minutes(time) - from * 60) / 60) * hour;
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  return (
    <DndContext
      sensors={sensors}
      // A keyboard drag has no pointer to be within.
      collisionDetection={(args) =>
        args.pointerCoordinates ? pointerWithin(args) : closestCenter(args)
      }
      onDragStart={({ active }) =>
        hold({ task: loose.find((t) => t.id === active.id)! })
      }
      onDragOver={({ over }) =>
        hold((d) => d && { ...d, slot: over ? String(over.id) : undefined })
      }
      onDragCancel={() => hold(undefined)}
      onDragEnd={({ over }) => {
        if (drag && over) {
          const [day, time] = String(over.id).split("T") as [string, string];
          onPlace(drag.task, day, time);
        }
        hold(undefined);
      }}
    >
      <div className="ag-week">
        <section className="ag-unscheduled" aria-labelledby="ag-loose">
          <h2 id="ag-loose">Sin horario · {loose.length}</h2>
          <p>Arrastra al calendario para reservar hora.</p>
          <ul>
            {loose.map((t) => (
              <Unscheduled
                key={t.id}
                task={t}
                matter={matter(t)}
                enabled={enabled}
                onOpen={onOpen}
                onPlace={onPlace}
              />
            ))}
          </ul>
        </section>
        <div className="ag-cal">
          <div className="ag-heads">
            <span>{city(zone)}</span>
            {days.map((d, i) => (
              <span
                key={d}
                aria-current={d === today ? "date" : undefined}
                data-weekend={i > 4 || undefined}
              >
                {weekdays[dayParts(d)!.w]} <b>{dayParts(d)!.d}</b>
              </span>
            ))}
          </div>
          <div className="ag-allday">
            <span>todo el día</span>
            {days.map((d, i) => (
              <div
                key={d}
                data-today={d === today || undefined}
                data-weekend={i > 4 || undefined}
              >
                {events
                  .filter((e) => e.at.day === d && !e.at.time)
                  .map((e) => (
                    <Block
                      key={e.task.id}
                      {...e}
                      overdue={d < today && e.task.status !== "Hecha"}
                      zone={zone}
                      onOpen={onOpen}
                    />
                  ))}
              </div>
            ))}
          </div>
          <div
            className="ag-hours"
            style={{ blockSize: hours.length * hour - 16 }}
          >
            <div>
              {hours.map((h) => (
                <span key={h}>{h}:00</span>
              ))}
              {days.includes(today) && <b style={{ top: y(now) }}>{now}</b>}
            </div>
            {days.map((d, i) => (
              <div
                key={d}
                aria-label={shortDay(d)}
                role="group"
                data-today={d === today || undefined}
                data-weekend={i > 4 || undefined}
              >
                {hours.flatMap((h) =>
                  [0, 30].map((m) => {
                    const time =
                      String(h).padStart(2, "0") + ":" + (m ? "30" : "00");
                    return (
                      <Slot key={time} id={d + "T" + time} top={y(time)} />
                    );
                  }),
                )}
                {timed
                  .filter((e) => e.at.day === d)
                  .map((e) => (
                    <Block
                      key={e.task.id}
                      {...e}
                      zone={zone}
                      style={{ top: y(e.at.time!) - 2 }}
                      onOpen={onOpen}
                    />
                  ))}
                {d === today && (
                  <i className="ag-now" style={{ top: y(now) }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <DragOverlay
        dropAnimation={null}
        style={{ width: 118, height: 49 }}
        // The card hangs up and left of the pointer, clear of the slot.
        modifiers={[
          ({ transform }) => ({
            ...transform,
            x: transform.x - 83,
            y: transform.y - 35,
          }),
        ]}
      >
        {drag && (
          <div className="ag-block ag-ghost" data-tone="task">
            <b>
              <TypeIcon tag="Tarea" />
              Tarea{drag.slot && " · " + drag.slot.slice(11)}
            </b>
            <span>{drag.task.deadline?.display?.week ?? drag.task.name}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

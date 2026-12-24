import { row, type EntityOf } from "./model";

type Task = EntityOf<"task">;

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const formatters = new Map<string, Intl.DateTimeFormat>();
export function wall(ms: number, zone: string) {
  let fmt = formatters.get(zone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone,
      dateStyle: "short",
      timeStyle: "short",
      hourCycle: "h23",
    });
    formatters.set(zone, fmt);
  }
  return fmt.format(ms).replace(" ", "T");
}

// Match both offsets at a daylight-saving transition. A gap has no instant.
export function instants(date: string, zone: string) {
  const nominal = Date.parse(date + "Z");
  if (!Number.isFinite(nominal)) return [];
  const times = new Set<number>();
  for (const delta of [-86400000, 0, 86400000]) {
    const probe = nominal + delta;
    const candidate = nominal + probe - Date.parse(wall(probe, zone) + "Z");
    if (wall(candidate, zone) === date) times.add(candidate);
  }
  return [...times].sort((a, b) => a - b);
}
export function shift(date: string, days: number, months = 0) {
  const value = new Date(date + "Z");
  const original = value.getUTCDate();
  if (months) {
    value.setUTCDate(1);
    value.setUTCMonth(value.getUTCMonth() + months + 1, 0);
    value.setUTCDate(Math.min(original, value.getUTCDate()));
  }
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 16);
}
export function schedule(
  task: Task,
  previous: Task | undefined,
  all: Task[],
  options: {
    repeat: string;
    count: number;
    scope: string;
    fold: string;
    allow: boolean;
  },
) {
  const { repeat, count, scope, fold, allow } = options;
  const tasks: Task[] = [task];
  if (!previous && repeat) {
    if (!Number.isInteger(count) || count < 2 || count > 52)
      throw Error("Elige entre 2 y 52 fechas.");
    task.series = task.id;
    task.frequency = repeat;
    for (let i = 1; i < count; i++) {
      const date = shift(
        task.date!,
        repeat === "Mensual" ? 0 : i * (repeat === "Semanal" ? 7 : 1),
        repeat === "Mensual" ? i : 0,
      );
      tasks.push({ ...task, id: row("task", "").id, date });
    }
  } else if (previous?.series && scope === "series") {
    const delta =
      (Date.parse(task.date! + "Z") - Date.parse(previous.date! + "Z")) / 60000;
    for (const other of all) {
      if (
        other.id === previous.id ||
        other.series !== previous.series ||
        other.trash ||
        other.status === "Hecha"
      )
        continue;
      const copy = { ...other };
      if (task.name !== previous.name) copy.name = task.name;
      for (const key of ["owner", "text", "tag", "zone"] as const)
        if (task[key] !== previous[key]) copy[key] = task[key];
      if (delta)
        copy.date = new Date(Date.parse(other.date! + "Z") + delta * 60000)
          .toISOString()
          .slice(0, 16);
      tasks.push(copy);
    }
  }
  const touched = new Set(tasks.map((t) => t.id));
  const occupied = all.filter(
    (t) => !t.trash && !touched.has(t.id) && t.status !== "Hecha",
  );
  for (const t of tasks) {
    const choices = instants(t.date!, t.zone || localZone());
    if (!choices.length)
      throw Error(
        "Hora inexistente en " + t.zone + " · " + t.date + ". Elige otra hora.",
      );
    if (choices.length > 1 && !fold && !choices.includes(t.instant!))
      throw Error(
        "Hora ambigua · " + t.date + ". Elige la primera o segunda aparición.",
      );
    t.instant =
      choices.length === 1
        ? choices[0]
        : fold
          ? choices[Number(fold)]
          : t.instant;
    if (
      !allow &&
      occupied.some(
        (x) =>
          x.owner === t.owner &&
          (x.instant ?? Date.parse(x.date!)) === t.instant,
      )
    )
      throw Error(
        "Conflicto de horario · " +
          t.date +
          ". Cambia la hora o confirma la coincidencia.",
      );
    occupied.push(t);
  }
  return tasks;
}

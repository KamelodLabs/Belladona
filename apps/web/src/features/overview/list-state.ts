export type Urgency = "overdue" | "today" | "soon" | "none";

const utcDay = (iso: string) => Date.parse(iso.slice(0, 10) + "T00:00Z");

/** Urgency of a due date: red when overdue or today, amber within 3 days. */
export function dueUrgency(due: string | undefined, today: string): Urgency {
  if (!due) return "none";
  const days = (utcDay(due) - utcDay(today)) / 864e5;
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  return days <= 3 ? "soon" : "none";
}

/** A list with active filters that shows nothing is a failed search, not a first run. */
export const emptyVariant = (filtered: boolean) =>
  filtered ? "no-results" : "first-run";

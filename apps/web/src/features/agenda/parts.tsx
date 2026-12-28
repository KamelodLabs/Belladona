/** Small marks shared by the list, the panel and the week. */
import {
  CircleCheck,
  CircleDashed,
  FileClock,
  Landmark,
  PencilLine,
  Ruler,
  Scale,
  SquareCheck,
} from "lucide-react";
import type { Task } from "../../contracts";

const icons = {
  "Plazo procesal": Scale,
  Término: Scale,
  Audiencia: Landmark,
  "Venc. contractual": FileClock,
};
export function TypeIcon({ tag }: { tag?: string }) {
  const Icon = icons[tag as keyof typeof icons] ?? SquareCheck;
  return <Icon aria-hidden="true" />;
}

export function Source({ task }: { task: Task }) {
  const d = task.deadline;
  if (!d) return null;
  if (d.source === "calculated")
    return (
      <span className="ag-source" data-source="calculated">
        <Ruler aria-hidden="true" />
        {"Calculado" + (d.label ? " · " + d.label : "")}
      </span>
    );
  if (d.source === "manual")
    return (
      <span className="ag-source">
        <PencilLine aria-hidden="true" />
        {"Manual" + (d.label ? " · " + d.label : "")}
      </span>
    );
  return (
    <span className="ag-source">
      <CircleDashed aria-hidden="true" />
      Sin regla para este foro
    </span>
  );
}

/** Its own state, not a verification chip. */
export function Confirmation({ task }: { task: Task }) {
  if (task.deadline?.source === "no_rule" && !task.date) return <span />;
  return task.confirmed === false ? (
    <span className="ag-conf" data-state="unconfirmed">
      <CircleDashed aria-hidden="true" />
      Sin confirmar
    </span>
  ) : (
    <span className="ag-conf">
      <CircleCheck aria-hidden="true" />
      Confirmado
    </span>
  );
}

/** A stored address is a link only when it is one over https. */
export const safeUrl = (url?: string) =>
  url && /^https:\/\//.test(url) ? url : undefined;

export const placeLong = (place = "") =>
  place.startsWith("UE") ? "Unión Europea" : place.replace(" · ", ", ");

import { ChevronLeft, ChevronRight, CircleDashed } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/shared/ui";
import {
  addMonths,
  city,
  dayParts,
  fullDay,
  monthDays,
  monthNames,
} from "./model";
import { Subscribe } from "./subscribe";

export function Side({
  today,
  zone,
  marks,
  unconfirmed,
  only,
  onOnly,
  onDay,
}: {
  today: string;
  zone: string;
  /** Days with something open; `true` when it is overdue. */
  marks: Map<string, boolean>;
  unconfirmed: number;
  only: boolean;
  onOnly: () => void;
  onDay: (day: string) => void;
}) {
  const [month, set] = useState(today.slice(0, 7));
  const title =
    monthNames[Number(month.slice(5)) - 1] + " " + month.slice(0, 4);
  return (
    <aside className="ag-side" aria-label="Calendario del mes">
      <div className="ag-month">
        <h2>{title}</h2>
        <IconButton
          label="Mes anterior"
          icon={ChevronLeft}
          size="compact"
          onClick={() => set(addMonths(month, -1))}
        />
        <IconButton
          label="Mes siguiente"
          icon={ChevronRight}
          size="compact"
          onClick={() => set(addMonths(month, 1))}
        />
      </div>
      <div className="ag-grid" role="group" aria-label={title}>
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <span key={i} aria-hidden="true">
            {d}
          </span>
        ))}
        {monthDays(month).map((day) => (
          <button
            key={day}
            type="button"
            aria-label={fullDay(day) + (marks.has(day) ? ", con fechas" : "")}
            aria-current={day === today ? "date" : undefined}
            data-outside={day.slice(0, 7) !== month || undefined}
            data-mark={
              marks.has(day) ? (marks.get(day) ? "late" : "has") : undefined
            }
            onClick={() => onDay(day)}
          >
            <span>{dayParts(day)!.d}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="ag-pending"
        aria-pressed={only}
        onClick={onOnly}
      >
        <CircleDashed aria-hidden="true" />
        Sin confirmar: {unconfirmed}
      </button>
      <Subscribe />
      <small>
        Hora de{" "}
        {zone === "America/Mexico_City" ? "Ciudad de México" : city(zone)}
      </small>
    </aside>
  );
}

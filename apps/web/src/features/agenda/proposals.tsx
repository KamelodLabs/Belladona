/** Dates the agent read in one document, waiting for a person (`P4cgEa`). */
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Button, Checkbox } from "@/shared/ui";
import { dayParts, dayMonth, longWeekday } from "./model";
import type { Proposals } from "./stored";

export function ProposalList({
  set,
  matter,
  allowed,
  accept,
  discard,
  onBack,
  onPage,
}: {
  set: Proposals;
  matter?: string;
  allowed: boolean;
  accept: (ids: string[]) => void;
  discard: (id: string) => void;
  onBack: () => void;
  onPage: (page: number, quote: string) => void;
}) {
  const [off, turnOff] = useState(
    () => new Set(set.items.filter((i) => i.unchecked).map((i) => i.id)),
  );
  const chosen = set.items.filter((i) => !off.has(i.id)).map((i) => i.id);
  const toggle = (id: string) => {
    const next = new Set(off);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    turnOff(next);
  };
  return (
    <div className="ag-proposals">
      <button type="button" className="ag-back" onClick={onBack}>
        <ArrowLeft aria-hidden="true" />
        Agenda
      </button>
      <h2>
        {set.items.length === 1
          ? "1 fecha por revisar · extraída de "
          : set.items.length + " fechas por revisar · extraídas de "}
        {set.document}
      </h2>
      <p>
        {[matter, set.context].filter(Boolean).join(" · ")} · Son borradores: no
        entran a la agenda ni envían recordatorios hasta que los aceptes.
      </p>
      <div className="ag-all">
        <Checkbox
          label={`${chosen.length} de ${set.items.length} seleccionadas`}
          checked={chosen.length === set.items.length && !!chosen.length}
          mixed={chosen.length > 0 && chosen.length < set.items.length}
          disabled={!allowed}
          onChange={() =>
            turnOff(
              new Set(
                chosen.length === set.items.length
                  ? set.items.map((i) => i.id)
                  : [],
              ),
            )
          }
        />
        <Button
          variant="primary"
          disabled={!allowed || !chosen.length}
          onClick={() => accept(chosen)}
        >
          Aceptar seleccionadas ({chosen.length})
        </Button>
      </div>
      <ul>
        {set.items.map((item) => (
          <li key={item.id}>
            <Checkbox
              label={"Seleccionar " + item.title}
              hideLabel
              checked={!off.has(item.id)}
              disabled={!allowed}
              onChange={() => toggle(item.id)}
            />
            <span className="ag-when">
              <b>{dayMonth(item.day)}</b>
              <small>
                {dayParts(item.day) && longWeekday(item.day)}
                {item.time && " · " + item.time}
              </small>
            </span>
            <div>
              <h3>{item.title}</h3>
              <small>{item.basis}</small>
              <p>
                <i>{item.page && set.items.indexOf(item) + 1}</i>
                <q>{item.quote}</q>
                <button
                  type="button"
                  onClick={() => onPage(item.page, item.quote)}
                >
                  pág. {item.page}
                </button>
              </p>
            </div>
            <span>
              <Button
                variant="ghost"
                size="compact"
                disabled={!allowed}
                onClick={() => discard(item.id)}
              >
                Descartar
              </Button>
              <Button
                size="compact"
                disabled={!allowed}
                onClick={() => accept([item.id])}
              >
                Aceptar
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

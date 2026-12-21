import { useState, type RefObject } from "react";
import { X, ArrowUpRight, MessageSquarePlus } from "lucide-react";
import type { structure } from "./document-map";
import { Btn } from "./ui";

type Block = ReturnType<typeof structure>[number];
export const terms =
  /(\b(?:\d+|un|una|dos|tres|seis|doce|treinta|sesenta|noventa)\s+(?:d[ií]as?|semanas?|mes(?:es)?|años?|horas?)\b|\b(?:plazos?|vencimiento|prórroga|d[ií]as?|meses|años)\b)/iu;
export const money =
  /((?:[$€]\s*)?\d[\d.,]*\s*(?:%|pesos?\b|MXN\b|USD\b|EUR\b)|[$€]\s*\d[\d.,]*|\b(?:pesos?|dólares|euros)\b)/iu;
export function ClauseReview({
  dialog,
  blocks,
  editable,
  go,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  blocks: Block[];
  editable: boolean;
  go: (b: Block, comment: boolean) => void;
}) {
  const [filter, setFilter] = useState(0);
  const [position, select] = useState(0);
  const [opened, setOpen] = useState(false);
  const groups = [
    { label: "Todo el texto", pattern: null },
    { label: "Plazos", pattern: terms },
    { label: "Importes", pattern: money },
  ];
  const pattern = groups[filter].pattern;
  let heading = "Inicio del documento";
  const rows = opened
    ? blocks.map((block) => {
        if (block.level) heading = block.text;
        return { heading, block };
      })
    : [];
  const matches = rows.filter(
    ({ block }) => !pattern || pattern.test(block.text),
  );
  const active = matches.find((r) => r.block.at === position) ?? matches[0];
  function jump(comment: boolean) {
    if (!active) return;
    dialog.current?.close();
    go(active.block, comment);
  }
  return (
    <dialog
      ref={dialog}
      className="clauseReview"
      aria-label="Revisión por cláusulas"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <div className="reviewTitle">
        <strong>Revisión por cláusulas</strong>
        <Btn label="Cerrar revisión" onClick={() => dialog.current?.close()}>
          <X />
        </Btn>
      </div>
      <div className="reviewFilters">
        {groups.map(({ label, pattern: p }, i) => (
          <Btn
            key={label}
            aria-pressed={filter === i}
            onClick={() => {
              setFilter(i);
              select(0);
            }}
          >
            {label}{" "}
            {rows.filter(({ block }) => !p || p.test(block.text)).length}
          </Btn>
        ))}
      </div>
      <div className="reviewSplit">
        <div key={filter}>
          {matches.map(({ block, heading }) => (
            <Btn
              key={block.at}
              aria-pressed={active?.block.at === block.at}
              onClick={() => select(block.at)}
            >
              <strong>{heading}</strong>
              {!block.level && <span>{block.text}</span>}
            </Btn>
          ))}
        </div>
        <div aria-live="polite">
          {active ? (
            <>
              <small>{active.heading}</small>
              <p>
                {pattern
                  ? active.block.text
                      .split(pattern)
                      .map((part, i) =>
                        i % 2 ? <mark key={i}>{part}</mark> : part,
                      )
                  : active.block.text}
              </p>
              <Btn onClick={() => jump(false)}>
                <ArrowUpRight />
                Ir al párrafo
              </Btn>
              {editable && (
                <Btn onClick={() => jump(true)}>
                  <MessageSquarePlus />
                  Comentar párrafo
                </Btn>
              )}
            </>
          ) : (
            <p>Sin coincidencias en el texto.</p>
          )}
        </div>
      </div>
      <div className="reviewHint">
        Búsqueda literal por palabras y cifras. Verifica cada resultado en su
        contexto.
      </div>
    </dialog>
  );
}

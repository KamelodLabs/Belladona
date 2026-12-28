// The agent beside the table: what it answered about it, and a composer that
// takes the next question to a conversation with these documents.
import {
  ArrowUp,
  Briefcase,
  Check,
  Files,
  Maximize2,
  Paperclip,
  Table2,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import type { TableReview } from "../../contracts";
import { IconButton, usePanelLayer } from "@/shared/ui";

export function AgentPanel({
  table,
  matter,
  onClose,
  onCell,
  onExpand,
  onSend,
}: {
  table: TableReview;
  matter?: string;
  onClose: () => void;
  onCell: (docId: string, columnId: string) => void;
  onExpand: () => void;
  onSend: (text: string) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  usePanelLayer(heading, onClose);
  const [text, type] = useState("");
  const { asked } = table;
  return (
    <aside className="tr-agent" aria-labelledby="tr-agent">
      <header>
        <h2 id="tr-agent" ref={heading} tabIndex={-1}>
          Agente
        </h2>
        <IconButton
          label="Abrir en Agente"
          icon={Maximize2}
          onClick={onExpand}
        />
        <IconButton label="Cerrar el agente" icon={X} onClick={onClose} />
      </header>
      <div className="tr-thread">
        <span className="tr-context">
          <Table2 aria-hidden="true" />
          Contexto: esta tabla · {table.documentIds.length} documentos
        </span>
        {asked && (
          <>
            <p className="tr-question">{asked.question}</p>
            <p className="tr-trace">
              <Check aria-hidden="true" />
              {asked.trace}
            </p>
            <p>{asked.intro}</p>
            <ol>
              {asked.points.map((point, i) => (
                <li key={point.title}>
                  <span className="tr-chip" data-solid="">
                    {i + 1}
                  </span>
                  <b>{point.title}</b>
                  <p>{point.text}</p>
                  <button
                    type="button"
                    onClick={() =>
                      onCell(point.cells[0]!.docId, point.cells[0]!.columnId)
                    }
                  >
                    {point.link}
                  </button>
                </li>
              ))}
            </ol>
            <div className="tr-caveats">
              <b>Puntos a verificar</b>
              {asked.caveats.map((c) => (
                <p key={c}>{c}</p>
              ))}
            </div>
          </>
        )}
      </div>
      <form
        className="tr-ask"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onSend(text.trim());
        }}
      >
        <span>
          <small>
            <Briefcase aria-hidden="true" />
            {matter ?? "Sin expediente"}
          </small>
          <small>
            <Files aria-hidden="true" />
            Esta tabla
          </small>
        </span>
        <textarea
          aria-label="Pregunta sobre esta tabla"
          placeholder="Pregunta sobre esta tabla"
          value={text}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form!.requestSubmit();
            }
          }}
        />
        <Paperclip aria-hidden="true" />
        <button type="submit" aria-label="Enviar">
          <ArrowUp aria-hidden="true" />
        </button>
      </form>
    </aside>
  );
}

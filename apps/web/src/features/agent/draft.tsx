import { Download, SquareArrowOutUpRight, X } from "lucide-react";
import { useState } from "react";
import { Button, IconButton, SegmentedControl, Tag } from "../../shared/ui";

/** The document being written, beside the conversation. */
export function DraftPanel({
  title,
  version,
  paragraphs,
  pending = [],
  writing,
  onClose,
  onExport,
  onOpen,
}: {
  title: string;
  version: string;
  /** A paragraph that starts with `# ` is a centred heading. */
  paragraphs: string[];
  pending?: string[];
  writing?: boolean;
  onClose: () => void;
  onExport: () => void;
  onOpen: () => void;
}) {
  const [mode, set] = useState("Editar");
  return (
    <aside className="agDraft" aria-label="Borrador">
      <header>
        <h2>{title}</h2>
        <Tag>{version}</Tag>
        <IconButton label="Cerrar borrador" icon={X} onClick={onClose} />
      </header>
      <div className="agDraftBar">
        <SegmentedControl
          label="Modo"
          options={[
            ["Editar", "Editar"],
            ["Sugerir", "Sugerir"],
            ["Leer", "Leer"],
          ]}
          value={mode}
          onChange={set}
        />
        <Button icon={Download} onClick={onExport}>
          Exportar
        </Button>
        <Button icon={SquareArrowOutUpRight} onClick={onOpen}>
          Abrir en editor
        </Button>
      </div>
      <div className="agDesk" tabIndex={0} role="region" aria-label={title}>
        <article className="agSheet">
          {paragraphs.map((p, i) =>
            p.startsWith("# ") ? (
              <h3 key={i}>{p.slice(2)}</h3>
            ) : (
              <p key={i}>
                {p}
                {writing && i === paragraphs.length - 1 && (
                  <span className="agCaret" aria-hidden="true" />
                )}
              </p>
            ),
          )}
          {pending.map((heading, i) => (
            <div key={heading} className="agPending">
              <h4>{heading}</h4>
              {Array.from({ length: Math.max(1, 3 - i) }, (_, n) => (
                <span key={n} />
              ))}
            </div>
          ))}
        </article>
      </div>
    </aside>
  );
}

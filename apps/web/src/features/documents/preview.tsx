/** The panel beside the list: a page of the document and what was read from it. */
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ListTree,
  MessageCircle,
  X,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import type { Document } from "../../contracts";
import {
  Button,
  IconButton,
  Menu,
  MenuItem,
  Tag,
  usePanelLayer,
} from "@/shared/ui";
import { fileKind, pagesOf, stageOf, versionOf } from "./model";

const stages = {
  draft: "Borrador",
  review: "En revisión",
  final: "Final",
  shared: "Compartido con cliente",
};

export function Preview({
  doc,
  readOnly,
  onClose,
  onOpen,
  onCompare,
  onAsk,
  onConfirm,
  download,
}: {
  /** The original file, when there is one and this person may take it. */
  download?: ReactNode;
  doc: Document;
  readOnly: boolean;
  onClose: () => void;
  onOpen: () => void;
  onCompare?: () => void;
  /** Absent for a person who may not ask. */
  onAsk?: () => void;
  onConfirm: (label: string) => void;
}) {
  const root = useRef<HTMLElement>(null);
  usePanelLayer(root, onClose);
  const sheets = pagesOf(doc);
  const [at, turn] = useState(() =>
    Math.max(
      0,
      sheets.findIndex((s) => s.page === doc.excerpt?.page),
    ),
  );
  const sheet = sheets[at];
  const excerpt = doc.excerpt?.page === sheet?.page && doc.excerpt;
  const paragraphs = excerpt
    ? excerpt.paragraphs
    : (sheet?.blocks.map((b) => b.text) ?? []);
  const stage = stageOf(doc);
  const pending = doc.facts?.filter((f) => f.proposed).length ?? 0;
  return (
    <aside
      className="dc-preview"
      ref={root}
      tabIndex={-1}
      aria-label={"Vista previa: " + doc.name}
    >
      <header>
        <Tag>{fileKind(doc.name)}</Tag>
        <h2>{doc.name}</h2>
        <IconButton label="Cerrar vista previa" icon={X} onClick={onClose} />
        <span>
          v{versionOf(doc)}
          {stage && " · " + stages[stage]}
        </span>
        {sheet && (
          <span className="dc-pager">
            <IconButton
              label="Página anterior"
              icon={ChevronLeft}
              size="compact"
              disabled={!at}
              onClick={() => turn(at - 1)}
            />
            <span>
              Página {sheet.page} de {doc.pageCount ?? sheets.length}
            </span>
            <IconButton
              label="Página siguiente"
              icon={ChevronRight}
              size="compact"
              disabled={at === sheets.length - 1}
              onClick={() => turn(at + 1)}
            />
          </span>
        )}
        {!!doc.outline?.length && (
          <Menu
            label="Cláusulas"
            trigger={(p) => (
              <IconButton
                label="Cláusulas"
                icon={ListTree}
                size="compact"
                {...p}
              />
            )}
          >
            {doc.outline.map((o) => (
              <MenuItem
                key={o.label}
                disabled={!sheets.some((s) => s.page === o.page)}
                onClick={() => turn(sheets.findIndex((s) => s.page === o.page))}
              >
                {o.label}
              </MenuItem>
            ))}
          </Menu>
        )}
      </header>
      <div className="dc-peek">
        <article className="dc-sheet" data-theme="light" lang={doc.language}>
          {paragraphs.length ? (
            paragraphs.map((text, i) => <p key={i}>{text}</p>)
          ) : (
            <p>Sin texto disponible.</p>
          )}
        </article>
      </div>
      {!!doc.facts?.length && (
        <section className="dc-facts">
          <h3>
            Datos del documento
            {pending > 0 && " · " + pending + " por confirmar"}
          </h3>
          <dl>
            {doc.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd data-proposed={f.proposed || undefined}>
                  <span>{f.value}</span>
                  {f.proposed && (
                    <>
                      <b>Propuesto</b>
                      {!readOnly && (
                        <IconButton
                          label={"Confirmar " + f.label}
                          icon={Check}
                          size="compact"
                          onClick={() => onConfirm(f.label)}
                        />
                      )}
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <footer>
        <Button variant="primary" onClick={onOpen}>
          Abrir
        </Button>
        {download}
        {onCompare && (
          <Button disabled={versionOf(doc) < 2} onClick={onCompare}>
            Comparar versiones
          </Button>
        )}
        {onAsk && (
          <Button icon={MessageCircle} onClick={onAsk}>
            Preguntar al agente
          </Button>
        )}
      </footer>
    </aside>
  );
}

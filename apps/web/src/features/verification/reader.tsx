// The cited source beside the conversation, with the passage highlighted and
// the person's state on top. On a phone it is a sheet over the whole screen.
import { useEffect, useRef } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ArrowLeft,
  ArrowRight,
  Quote,
  TriangleAlert,
  X,
} from "lucide-react";
import type { StoredCitation } from "../../contracts";
import { Button, IconButton, Tag, usePanelLayer } from "@/shared/ui";
import { change, HumanChip, VerifyButton, type Reviewer } from "./human";
import { checkRows, fileTag, place } from "./labels";

export type PanelSource = {
  docId: string;
  name: string;
  text: string;
  /** The passage to highlight, exactly as the text holds it. */
  quote: string;
  found: boolean;
  label: number;
  /** Pages of the document, when it is known. */
  pages?: number;
  /** Absent for a passage that is not a citation, such as a proposed change. */
  citation?: StoredCitation;
};

/** The text by paragraph; the quoted stretch of each one is marked. */
function Passages({ text, quote }: { text: string; quote: string }) {
  const from = quote ? text.indexOf(quote) : -1;
  const to = from + quote.length;
  let end = 0;
  return text.split("\n").map((line, i) => {
    const start = end;
    end += line.length + 1;
    if (!line.trim()) return null;
    const a = Math.max(0, from - start);
    const b = Math.min(line.length, to - start);
    return from < 0 || a >= b ? (
      <p key={i}>{line}</p>
    ) : (
      <p key={i}>
        {line.slice(0, a)}
        <mark tabIndex={-1}>{line.slice(a, b)}</mark>
        {line.slice(b)}
      </p>
    );
  });
}

export function SourceReader({
  sources,
  index,
  go,
  close,
  openDocument,
  notify,
  reviewer,
}: {
  sources: PanelSource[];
  index: number;
  go: (index: number) => void;
  close: () => void;
  openDocument: (docId: string) => void;
  notify: (notice: string) => void;
  reviewer?: Reviewer;
}) {
  const source = sources[index];
  const root = useRef<HTMLElement>(null);
  // In the top layer it escapes a dialog that holds the conversation.
  useEffect(() => root.current?.showPopover(), []);
  usePanelLayer(root, close);
  useEffect(() => {
    const mark = root.current?.querySelector("mark");
    if (!mark) return;
    // The page opens at its top; it moves only for a passage out of sight.
    const view = mark.closest(".sourceBody")!.getBoundingClientRect();
    const box = mark.getBoundingClientRect();
    if (box.top < view.top || box.bottom > view.bottom)
      mark.scrollIntoView({ block: "center" });
    // Stepping with the keyboard keeps the focus on the arrows.
    if (document.activeElement === root.current)
      mark.focus({ preventScroll: true });
  }, [source?.quote, source?.text]);
  if (!source) return null;
  const { citation, name } = source;
  const where = place(citation, source.label, source.pages);
  const copy = () =>
    void navigator.clipboard
      .writeText("«" + source.quote + "» (" + name + ", " + where + ")")
      .then(
        () => notify("Cita copiada"),
        () => notify("No se pudo copiar la cita"),
      );
  const previous = () => go(index - 1);
  const next = () => go(index + 1);
  const count = "Cita " + (index + 1) + " de " + sources.length;
  return (
    <aside
      className="sourceReader"
      ref={root}
      tabIndex={-1}
      popover="manual"
      aria-label={"Fuente: " + name}
    >
      <header>
        <IconButton
          className="sourceBack"
          label="Volver"
          icon={ChevronLeft}
          onClick={close}
        />
        <Tag>{fileTag(citation, name)}</Tag>
        <div>
          <h2>{name}</h2>
          <small>{where}</small>
        </div>
        <IconButton
          className="sourceCopy"
          label="Copiar cita con página"
          icon={Copy}
          onClick={copy}
        />
        <IconButton label="Cerrar" icon={X} onClick={close} />
      </header>
      <nav aria-label="Citas de la respuesta">
        <IconButton
          label="Cita anterior"
          icon={ChevronLeft}
          size="compact"
          disabled={!index}
          onClick={previous}
        />
        <span>{count}</span>
        <IconButton
          label="Cita siguiente"
          icon={ChevronRight}
          size="compact"
          disabled={index === sources.length - 1}
          onClick={next}
        />
        {citation && (
          <>
            <HumanChip
              found={source.found}
              citation={citation}
              reviewer={reviewer}
            />
            <VerifyButton
              found={source.found}
              citation={citation}
              reviewer={reviewer}
            />
          </>
        )}
      </nav>
      <div className="sourceBody">
        {!source.found && (
          <p role="status" className="sourceNotice">
            <TriangleAlert aria-hidden="true" />
            No se pudo verificar la cita en esta versión. Revisa el documento
            antes de usarla.
          </p>
        )}
        <article
          className="readerPaper"
          data-theme="light"
          lang={citation?.language}
        >
          <Passages text={source.text} quote={source.quote} />
        </article>
      </div>
      <footer>
        <Button variant="ghost" icon={Quote} onClick={copy}>
          Copiar cita con página
        </Button>
        {source.docId && (
          <Button onClick={() => openDocument(source.docId)}>
            Abrir documento
          </Button>
        )}
      </footer>
      <div className="sourceSheet">
        {citation && (
          <>
            <b>Comprobaciones automáticas</b>
            <ul>
              {checkRows(citation.checks, citation.source.type === "authority")
                // A source in force is the normal case; anything else is said.
                .filter(
                  (row) => row.key !== "currency" || row.result !== "passed",
                )
                .map((row) => (
                  <li key={row.key} data-result={row.result}>
                    {row.result === "passed" ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <TriangleAlert aria-hidden="true" />
                    )}
                    {row.name}:{" "}
                    {row.value.charAt(0).toLowerCase() + row.value.slice(1)}
                  </li>
                ))}
            </ul>
          </>
        )}
        <div className="sourcePager">
          <Button
            aria-label="Cita anterior"
            disabled={!index}
            onClick={previous}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <div>
            <b>{count}</b>
            {citation && (
              <HumanChip
                found={source.found}
                citation={citation}
                reviewer={reviewer}
              />
            )}
          </div>
          <Button
            aria-label="Cita siguiente"
            disabled={index === sources.length - 1}
            onClick={next}
          >
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
        {citation && reviewer?.onReview && (
          <div className="sourceActions">
            <Button
              size="large"
              icon={TriangleAlert}
              onClick={() => change(citation, "problem", reviewer)}
            >
              Hay un problema
            </Button>
            <VerifyButton
              found={source.found}
              citation={citation}
              reviewer={reviewer}
              size="large"
              variant="primary"
            />
          </div>
        )}
      </div>
    </aside>
  );
}

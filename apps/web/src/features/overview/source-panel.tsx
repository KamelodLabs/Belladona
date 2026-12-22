// The cited document beside the conversation, with the quote highlighted and a
// bubble that steps through the answer's citations while following the quote.
import { useEffect, useRef, type RefObject } from "react";
import { ChevronLeft, ChevronRight, TriangleAlert, X } from "lucide-react";
import { DocumentReader } from "./reader";
import { A, Btn, Modal } from "./ui";

export type PanelSource = {
  docId: string;
  name: string;
  text: string;
  /** The passage to highlight, exactly as the text holds it. */
  quote: string;
  verified: boolean;
  label: number;
};

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), Math.max(low, high));

/** Follows the highlighted quote by frame: zoom and scroll move it without events. */
function CiteBubble({
  host,
  label,
  onPrevious,
  onNext,
  onClose,
}: {
  host: RefObject<HTMLDivElement | null>;
  label: string;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  const bubble = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const box = bubble.current;
      const root = host.current;
      const view = root?.closest("dialog")?.getBoundingClientRect();
      if (!box || !root || !view) return;
      const size = box.getBoundingClientRect();
      const mark = root.querySelector("mark")?.getBoundingClientRect();
      // Under the sticky title; docked to an edge while the quote is off screen.
      const top = view.top + 64;
      const bottom = view.bottom - size.height - 12;
      const left = view.left + 12;
      const right = view.right - size.width - 12;
      const want = mark
        ? mark.top - size.height - 8 >= top
          ? mark.top - size.height - 8
          : mark.bottom + 8
        : top;
      const x = clamp(mark?.left ?? left, left, right);
      const y = clamp(want, top, bottom);
      const origin = root.getBoundingClientRect();
      box.style.transform =
        "translate(" +
        Math.round(x - origin.left) +
        "px," +
        Math.round(y - origin.top) +
        "px)";
      box.style.visibility = "visible";
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [host, label]);
  return (
    <div
      ref={bubble}
      className="citeBubble"
      role="group"
      aria-label={label}
      style={{ visibility: "hidden" }}
    >
      <span>{label}</span>
      <Btn label="Cita anterior" disabled={!onPrevious} onClick={onPrevious}>
        <ChevronLeft />
      </Btn>
      <Btn label="Cita siguiente" disabled={!onNext} onClick={onNext}>
        <ChevronRight />
      </Btn>
      <Btn label="Cerrar cita" onClick={onClose}>
        <X />
      </Btn>
    </div>
  );
}

export function SourcePanel({
  sources,
  index,
  go,
  close,
}: {
  sources: PanelSource[];
  index: number;
  go: (index: number) => void;
  close: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const source = sources[index];
  if (!source) return null;
  return (
    <Modal drawer title={source.name} exit={close}>
      <div className="between">
        <small>Versión citada · {source.label}</small>
        <A to={"/studio/" + source.docId}>Abrir documento actual</A>
      </div>
      {!source.verified && (
        <p role="status" className="sourceNotice">
          <TriangleAlert aria-hidden="true" />
          No se pudo verificar la cita en esta versión. Revisa el documento
          antes de usarla.
        </p>
      )}
      <div className="sourceHost" ref={host}>
        <DocumentReader
          doc={{ name: source.name, text: source.text }}
          quote={source.quote}
        />
        <CiteBubble
          host={host}
          label={"Cita " + (index + 1) + " de " + sources.length}
          onPrevious={index > 0 ? () => go(index - 1) : undefined}
          onNext={index < sources.length - 1 ? () => go(index + 1) : undefined}
          onClose={close}
        />
      </div>
    </Modal>
  );
}

import { useEffect, useId, useRef, useState } from "react";
import type { Citation } from "../../contracts";
import type { Reviewer } from "./human";
import { shortSource } from "./labels";
import { SourcePopover } from "./popover";
import { hasSource } from "./rules";

export type SourceView = {
  name: string;
  /** Number of the cited version of a document. */
  label: number;
  text?: string;
  found?: boolean;
  /** The source drawn as its own row, under this title. */
  row?: string;
};

/** Beside the answer column when it fits, otherwise under or over the chip. */
function position(chip: HTMLElement, card: HTMLElement) {
  const c = chip.getBoundingClientRect();
  const reader = document.querySelector(".sourceReader");
  // Beside the reader the card starts where the whole thread column ends.
  const thread = reader && chip.closest<HTMLElement>(".agThread");
  const box = (
    thread ||
    chip.closest(".answerText") ||
    chip
  ).getBoundingClientRect();
  const column = {
    right:
      box.right -
      (thread ? parseFloat(getComputedStyle(thread).paddingRight) : 0),
  };
  const { offsetWidth: width, offsetHeight: height } = card;
  const gap = reader ? 13 : 40;
  const clamp = (v: number, max: number) => Math.max(8, Math.min(v, max - 8));
  let left = column.right + gap;
  let top = clamp(c.top + c.height / 2 - 115, innerHeight - height);
  if (left + width > innerWidth - 8) {
    left = clamp(c.left, innerWidth - width);
    top =
      c.bottom + 6 + height > innerHeight && c.top > height + 6
        ? c.top - height - 6
        : c.bottom + 6;
  }
  // The line from the chip to a card that sits beside the answer.
  card.style.setProperty("--lead", Math.max(0, left - c.right - 6) + "px");
  card.style.setProperty("--lead-top", c.top + c.height / 2 - top + "px");
  card.toggleAttribute("data-beside", left >= column.right);
  card.style.left = left + "px";
  card.style.top = top + "px";
}

/**
 * The numbered chip. Hover or focus shows its source; a click opens the
 * document, or pins the popover of an authority, which has no document.
 */
export function CitationChip({
  citation,
  source,
  total,
  reviewer,
  active,
  open,
}: {
  citation: Citation;
  source: SourceView;
  total: number;
  reviewer?: Reviewer;
  /** The source reader is showing this citation. */
  active?: boolean;
  open: () => void;
}) {
  const [shown, set] = useState<"hover" | "pinned">();
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);
  const chip = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  // Set while the source is being read: the focus that comes back is a return,
  // not a visit, and must not open the card again.
  const reading = useRef(false);
  const authority = citation.source.type === "authority";
  function later(next: "hover" | undefined, delay: number) {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => set((now) => (now === "pinned" ? now : next)),
      delay,
    );
  }
  function hide() {
    clearTimeout(timer.current);
    set(undefined);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!shown) return;
    const node = card.current!;
    node.showPopover();
    const follow = () => position(chip.current!, node);
    follow();
    const outside = (e: PointerEvent) => {
      if (!wrap.current!.contains(e.target as Node)) hide();
    };
    addEventListener("scroll", follow, true);
    addEventListener("resize", follow);
    addEventListener("pointerdown", outside);
    return () => {
      removeEventListener("scroll", follow, true);
      removeEventListener("resize", follow);
      removeEventListener("pointerdown", outside);
    };
  }, [shown]);
  const page =
    citation.source.type === "document" ? citation.source.page : undefined;
  const label =
    source.row && page
      ? source.row + " · pág. " + page
      : shortSource(citation, source.name, source.label);
  const problem =
    citation.human.state === "problem" ||
    citation.location !== "located" ||
    !hasSource(citation) ||
    citation.checks.verbatim.result === "failed";
  return (
    <span
      className="citeWrap"
      ref={wrap}
      onMouseEnter={() => later("hover", 140)}
      onMouseLeave={() => later(undefined, 300)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) hide();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !shown) return;
        e.preventDefault();
        e.stopPropagation();
        chip.current!.focus();
        hide();
      }}
    >
      <button
        ref={chip}
        type="button"
        className="cite"
        data-active={active || !!shown || undefined}
        data-problem={problem || undefined}
        aria-label={
          "Cita " +
          citation.number +
          ": " +
          label +
          (problem ? ". Requiere revisión" : "")
        }
        aria-expanded={!!shown}
        aria-controls={shown ? id : undefined}
        onFocus={(e) => {
          if (!reading.current && e.target.matches(":focus-visible"))
            later("hover", 0);
          reading.current = false;
        }}
        onClick={() => {
          clearTimeout(timer.current);
          if (authority) return set("pinned");
          reading.current = true;
          hide();
          open();
        }}
      >
        <span className="citeNumber">{citation.number}</span>
        {/* The space is for the text a screen reader compares with the name. */}
        <span className="citeLabel"> {label}</span>
      </button>
      {shown && (
        <div
          ref={card}
          id={id}
          popover="manual"
          role="dialog"
          aria-label={"Fuente de la cita " + citation.number}
          className="sourcePopover"
          data-authority={authority || undefined}
          data-pinned={shown === "pinned" || undefined}
        >
          <SourcePopover
            found={source.found}
            citation={citation}
            name={source.name}
            text={source.text}
            version={source.label}
            total={total}
            reviewer={reviewer}
            onOpen={() => {
              hide();
              open();
            }}
          />
        </div>
      )}
    </span>
  );
}

import { Extension } from "@tiptap/core";
import type { Editor } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { diffWordsWithSpace } from "diff";
import { useLayoutEffect, useMemo, useState } from "react";
import { Btn } from "./ui";

const key = new PluginKey<DecorationSet>("pendingRevision");
export const revisionMarks = Extension.create({
  name: "pendingRevision",
  addProseMirrorPlugins: () => [
    new Plugin({
      key,
      state: {
        init: () => DecorationSet.empty,
        apply(tr, previous: DecorationSet) {
          const marks: Decoration[] | undefined = tr.getMeta(key);
          return marks
            ? DecorationSet.create(tr.doc, marks)
            : tr.docChanged
              ? DecorationSet.empty
              : previous;
        },
      },
      props: { decorations: (state) => key.getState(state) },
    }),
  ],
});

function segments(original: string, target: string) {
  const parts = diffWordsWithSpace(original, target, {
    timeout: 60,
    maxEditLength: 1500,
  });
  if (original === target) return [];
  // A shared preposition or punctuation alone cannot anchor separate decisions.
  const shared = parts?.some(
    (part) =>
      !part.added &&
      !part.removed &&
      part.value
        .match(/[\p{L}\p{N}]+/gu)
        ?.some(
          (word) =>
            !/^(?:de|del|la|el|las|los|en|con|por|a|al|y|o|un|una|que)$/iu.test(
              word,
            ),
        ),
  );
  if (!parts || !shared) return [{ at: 0, before: original, after: target }];
  let at = 0;
  const rows: { at: number; before: string; after: string }[] = [];
  let changing = false;
  for (const part of parts) {
    if (part.added || part.removed) {
      if (!changing) rows.push({ at, before: "", after: "" });
      const row = rows[rows.length - 1];
      if (part.added) row.after += part.value;
      else row.before += part.value;
      changing = true;
    } else changing = false;
    if (!part.added) at += part.value.length;
  }
  return rows;
}
const label = (s: string) => s.trim() || (s.length ? "Espacio" : "Sin texto");

export function ReviewChoices({
  parked,
  editor,
  from,
  original,
  value,
  update,
}: {
  parked: boolean;
  editor: Editor;
  from: number;
  original: string;
  value: string;
  update: (text: string) => void;
}) {
  const [choice, setChoice] = useState<{
    target: string;
    result: string;
    kept: number[];
  }>();
  const current = choice?.result === value ? choice : undefined;
  const target = current?.target ?? value;
  const rows = useMemo(() => segments(original, target), [original, target]);
  const kept = current?.kept;
  useLayoutEffect(() => {
    if (parked) return;
    const frame = requestAnimationFrame(() => {
      if (editor.isDestroyed) return;
      const view = editor.view;
      const canvas = view.dom.closest(".canvas");
      if (!canvas || from + original.length > view.state.doc.content.size)
        return;
      const bounds = canvas.getBoundingClientRect();
      const top = view.coordsAtPos(from).top;
      const bottom = view.coordsAtPos(from + original.length).bottom;
      if (top < bounds.top + 12 || bottom > bounds.bottom - 12) {
        const margin = Math.max(12, (bounds.height - (bottom - top)) / 2);
        canvas.scrollBy({
          top: top - bounds.top - margin,
          behavior: "instant",
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [editor, from, original, parked]);
  function toggle(i: number) {
    const next = kept?.includes(i)
      ? kept.filter((n) => n !== i)
      : [...(kept ?? []), i];
    let result = original;
    for (let j = rows.length - 1; j >= 0; j--) {
      if (next.includes(j)) continue;
      const { at, before, after } = rows[j];
      result = result.slice(0, at) + after + result.slice(at + before.length);
    }
    setChoice({ target, result, kept: next });
    update(result);
  }
  useLayoutEffect(() => {
    if (parked) return;
    const marks: Decoration[] = [];
    rows.forEach(({ at, before, after }, i) => {
      if (kept?.includes(i)) return;
      const pos = from + at;
      if (before)
        marks.push(
          Decoration.inline(pos, pos + before.length, {
            class: "pendingRemoval",
          }),
        );
      if (after)
        marks.push(
          Decoration.widget(
            pos + before.length,
            () => {
              const el = document.createElement("span");
              el.className = "pendingInsertion";
              el.dataset.insert = after;
              el.setAttribute("aria-hidden", "true");
              return el;
            },
            { side: -1 },
          ),
        );
    });
    const doc = editor.state.doc;
    function paint(items: Decoration[]) {
      if (!editor.isDestroyed && editor.state.doc === doc)
        editor.view.dispatch(
          editor.state.tr.setMeta(key, items).setMeta("addToHistory", false),
        );
    }
    paint(marks);
    return () => paint([]);
  }, [editor, from, rows, kept, parked]);
  return (
    <div className="reviewChoices">
      <details>
        <summary>Ver original</summary>
        <p>{original}</p>
      </details>
      <small role="status">
        {rows.length - (kept?.length ?? 0)} de {rows.length} cambios incluidos
      </small>
      {rows.map(({ before, after }, i) => (
        <div key={i} className="revisionChoice">
          <Btn
            aria-pressed={!!kept?.includes(i)}
            label={"Conservar original " + (i + 1) + ": " + label(before)}
            onClick={() => {
              if (!kept?.includes(i)) toggle(i);
            }}
          >
            {before && !kept?.includes(i) ? (
              <del>{label(before)}</del>
            ) : (
              label(before)
            )}
          </Btn>
          <span aria-hidden="true">→</span>
          <Btn
            aria-pressed={!kept?.includes(i)}
            label={"Usar propuesta " + (i + 1) + ": " + label(after)}
            onClick={() => {
              if (kept?.includes(i)) toggle(i);
            }}
          >
            {label(after)}
          </Btn>
        </div>
      ))}
    </div>
  );
}

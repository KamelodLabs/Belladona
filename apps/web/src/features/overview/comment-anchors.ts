import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node } from "@tiptap/pm/model";
import type { Note } from "./model";

export function attached(doc: Node, n: Note) {
  return (
    !!n.quote &&
    !n.detached &&
    n.from >= 0 &&
    n.to <= doc.content.size &&
    n.from < n.to &&
    doc.textBetween(n.from, n.to, "\n") === n.quote
  );
}

// Never search by quote: text can be repeated, or replaced with identical words.
export function mapNote(n: Note, tr: Transaction): Note {
  if (!n.quote || n.detached) return n;
  const next = {
    ...n,
    from: tr.mapping.map(n.from, 1),
    to: tr.mapping.map(n.to, -1),
  };
  return attached(tr.before, n) && attached(tr.doc, next)
    ? next
    : { ...n, detached: true };
}

export function replaceable(doc: Node, n: Note) {
  if (!attached(doc, n)) return false;
  const start = doc.resolve(n.from),
    end = doc.resolve(n.to);
  return (
    start.sameParent(end) &&
    start.parent.isTextblock &&
    start.parent.content.cut(start.parentOffset, end.parentOffset)
      .childCount === 1 &&
    start.nodeAfter?.isText &&
    n.quote.length === n.to - n.from
  );
}

export const anchors = new PluginKey<DecorationSet>("commentAnchors");
export const commentAnchors = Extension.create({
  name: "commentAnchors",
  addProseMirrorPlugins: () => [
    new Plugin({
      key: anchors,
      state: {
        init: () => DecorationSet.empty,
        apply(tr, previous: DecorationSet) {
          const marks: Decoration[] | undefined = tr.getMeta(anchors);
          return marks
            ? DecorationSet.create(tr.doc, marks)
            : previous.map(tr.mapping, tr.doc);
        },
      },
      props: { decorations: (state) => anchors.getState(state) },
    }),
  ],
});

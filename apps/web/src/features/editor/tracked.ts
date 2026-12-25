import { Mark, getText, getTextSerializersFromSchema } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { initials } from "../../shared/ui/marks";
import { Fragment, Node, Schema, Slice } from "@tiptap/pm/model";
import type { Mark as PmMark } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";
import { Transform } from "@tiptap/pm/transform";
import type { RichText, Version } from "../../contracts";

/** A stored time as a date; a value no date can hold reads as zero. */
export function stamp(at: unknown) {
  const t = Number(at);
  return new Date(Number.isFinite(t) && Math.abs(t) <= 8.64e15 ? t : 0);
}
/** A stored author as a bounded plain string. */
export const byline = (author: unknown) =>
  typeof author === "string" ? author.slice(0, 80) : "";

// Attributes are data about a change, never markup of their own.
const author = {
  default: "",
  parseHTML: (e: HTMLElement) => byline(e.dataset.author),
  renderHTML: (a: Record<string, unknown>) => ({
    "data-author": byline(a.author),
  }),
};
/** A reason or source for a change: plain text, bounded. */
export const note = (value: unknown) =>
  typeof value === "string" ? value.slice(0, 300) : "";
/**
 * Whose a change is never follows from its name. A person's carries their
 * member id in `by`; only the code that writes an agent's or a counterparty's
 * change sets `origin`.
 */
export type Origin = "agent" | "counterparty" | "member" | "";
const originOf = (a: Record<string, unknown>): Origin =>
  byline(a.by)
    ? "member"
    : a.origin === "agent" || a.origin === "counterparty"
      ? a.origin
      : "";
/** One key per person or writer; an unsigned person's goes by the name shown. */
export const authorKey = (c: { by: string; origin: Origin; author: string }) =>
  c.by || c.origin || "name:" + c.author;
const about = (name: "reason" | "source" | "topic") => ({
  default: "",
  parseHTML: (e: HTMLElement) => note(e.dataset[name]),
  renderHTML: (a: Record<string, unknown>) =>
    note(a[name]) ? { ["data-" + name]: note(a[name]) } : {},
});
const at = {
  default: 0,
  parseHTML: (e: HTMLElement) => stamp(e.dataset.at).getTime(),
  renderHTML: (a: Record<string, unknown>) => ({
    "data-at": String(stamp(a.at).getTime()),
  }),
};

/** Who is pasting. The editor sets it; unset, a pasted change is nobody's. */
export const paster = {
  current: (): { by: string; author: string } => ({ by: "", author: "" }),
};

/**
 * A pasted or dropped change never keeps what it says about itself, its author
 * least of all: it belongs to whoever pastes it, from now. Only marks the
 * application writes are the agent's. Not in parseHTML: the editor re-reads its
 * own DOM through it.
 */
export function foreign(
  slice: Slice,
  who = paster.current(),
  at = Date.now(),
): Slice {
  const clean = (fragment: Fragment): Fragment =>
    Fragment.fromArray(
      fragment.content.map((node) =>
        (node.isText ? node : node.copy(clean(node.content))).mark(
          node.marks.map((m) =>
            m.type.name === "insertion" || m.type.name === "deletion"
              ? m.type.create({ ...who, at })
              : m,
          ),
        ),
      ),
    );
  return new Slice(clean(slice.content), slice.openStart, slice.openEnd);
}
const tracked = (name: "insertion" | "deletion", tag: "ins" | "del") =>
  Mark.create({
    name,
    inclusive: false,
    addAttributes: () => ({
      author,
      // The member behind a change a person brought in.
      by: {
        default: "",
        parseHTML: (e: HTMLElement) => byline(e.dataset.by),
        renderHTML: (a: Record<string, unknown>) =>
          byline(a.by) ? { "data-by": byline(a.by) } : {},
      },
      origin: {
        default: "",
        parseHTML: (e: HTMLElement) => byline(e.dataset.origin),
        renderHTML: (a: Record<string, unknown>) =>
          byline(a.origin) ? { "data-origin": byline(a.origin) } : {},
      },
      at,
      reason: about("reason"),
      source: about("source"),
      topic: about("topic"),
    }),
    parseHTML: () => [{ tag: tag + "[data-author]" }],
    renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
  });

/** A fragment without struck text or the record of who changed what. */
function clean(content: Fragment): Fragment {
  const out: Node[] = [];
  content.forEach((node) => {
    if (node.marks.some((m) => m.type.name === "deletion")) return;
    const marks = node.marks.filter((m) => m.type.name !== "insertion");
    out.push(
      node.isText
        ? node.mark(marks)
        : node.copy(clean(node.content)).mark(marks),
    );
  });
  return Fragment.fromArray(out);
}

/** Tracked changes are real `<ins>` and `<del>` with their author and time. */
export const Insertion = tracked("insertion", "ins").extend({
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        transformPasted: (slice) => foreign(slice),
        decorations: (state) => {
          // One mark per author in a paragraph, stacked when there are two.
          const seen = new Map<number, string[]>();
          return DecorationSet.create(
            state.doc,
            changes(state.doc).flatMap((c) => {
              const block = state.doc.resolve(c.from).start();
              const authors = seen.get(block) ?? [];
              if (authors.includes(authorKey(c))) return [];
              seen.set(block, [...authors, authorKey(c)]);
              return Decoration.widget(
                c.from,
                () => {
                  const el = document.createElement("span");
                  el.className = "ed-who";
                  // Drawn by CSS, so it is never part of the text.
                  el.dataset.who = authorMark(c);
                  el.setAttribute("aria-hidden", "true");
                  el.style.setProperty("--stack", String(authors.length));
                  return el;
                },
                { side: -1, key: c.from + ":" + authorKey(c) },
              );
            }),
          );
        },
      },
    }),
  ],
});

/** The initials a margin or a card shows for an author. */
export const authorMark = (c: { author: string; origin: Origin }) =>
  c.origin === "counterparty"
    ? "CP"
    : c.origin === "agent"
      ? "Ag"
      : initials(c.author) || "?";
export const Deletion = tracked("deletion", "del").extend({
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        // Copy, cut and drag all pass here before any flavour is written.
        transformCopied: (slice) =>
          new Slice(clean(slice.content), slice.openStart, slice.openEnd),
        clipboardTextSerializer: (slice) => clipText(slice.content),
      },
    }),
  ],
});

const marked = (n: RichText, type: string) =>
  !!n.marks?.some((m) => m.type === type);
export const tracks = (n: RichText): boolean =>
  marked(n, "insertion") || marked(n, "deletion") || !!n.content?.some(tracks);

/** The document with every tracked change accepted or rejected. */
export function resolve(node: RichText, decision: "accept" | "reject") {
  const gone = decision === "accept" ? "deletion" : "insertion";
  const out: RichText = { ...node };
  if (node.marks)
    out.marks = node.marks.filter(
      (m) => m.type !== "insertion" && m.type !== "deletion",
    );
  if (node.content)
    out.content = node.content
      .filter((child) => !marked(child, gone))
      .map((child) => resolve(child, decision));
  return out;
}

/**
 * The text of the document as it reads now: struck words are not part of it, so
 * search, the agent and verification never see them.
 */
export function liveText(schema: Schema, json: RichText) {
  return getText(
    schema.nodeFromJSON(tracks(json) ? resolve(json, "accept") : json),
    {
      blockSeparator: "\n",
      textSerializers: getTextSerializersFromSchema(schema),
    },
  );
}

/** The plain text a copy takes, without what was struck. */
export function clipText(content: Fragment) {
  let text = "",
    first = true;
  content.descendants((node) => {
    if (node.isTextblock) {
      if (!first) text += "\n";
      first = false;
    }
    if (node.isText && !node.marks.some((m) => m.type.name === "deletion"))
      text += node.text;
  });
  return text;
}

/**
 * What accepting or rejecting everything leaves. With tracking on, rejecting
 * goes back to the baseline: not every edit made meanwhile carries a mark.
 * `finished` says whether the tracking tag may be cleared.
 */
export function decide(
  current: RichText,
  baseline: RichText | undefined,
  tracking: boolean,
  decision: "accept" | "reject",
) {
  const marked = tracks(current);
  if (!marked && !baseline) return;
  if (decision === "accept")
    return {
      json: marked ? resolve(current, "accept") : current,
      event: "Cambios aceptados",
      finished: true,
    };
  if (tracking && baseline)
    return {
      json: tracks(baseline) ? resolve(baseline, "reject") : baseline,
      event: "Original restaurado",
      finished: true,
    };
  if (!marked) return;
  return {
    json: resolve(current, "reject"),
    event: "Cambios rechazados",
    finished: !tracking,
  };
}

/**
 * The version tracking started from. Chosen by the person who started it,
 * never guessed from the order of the history.
 */
export const baselineOf = (d: { baseline?: number; versions?: Version[] }) =>
  d.versions?.[d.baseline ?? -1];

/**
 * Whether tracking holds edits that no mark records: rejecting the marks must
 * give back the baseline exactly, otherwise the document cannot leave.
 */
export function unrecorded(
  schema: Schema,
  current: RichText,
  baseline: RichText | undefined,
) {
  if (!baseline) return true;
  const same = (json: RichText) =>
    JSON.stringify(schema.nodeFromJSON(json).toJSON());
  return same(resolve(current, "reject")) !== same(baseline);
}

/** Why a tracked document cannot leave, naming the step that unblocks it. */
export function blockedReason(
  schema: Schema,
  current: RichText,
  baseline: RichText | undefined,
) {
  if (!unrecorded(schema, current, baseline)) return "";
  const step = !tracks(current)
    ? "No quedan cambios marcados, pero el texto no coincide con el original: en Cambios, usa «Aceptar todos»."
    : "Hay ediciones sin marca, como al deshacer una decisión: en Cambios, revisa la vista previa y usa «Aceptar todos».";
  return "Resuelve los cambios en seguimiento antes de continuar. " + step;
}

export type Change = {
  from: number;
  to: number;
  author: string;
  by: string;
  origin: Origin;
  at: number;
  removed: string;
  added: string;
  /** Why the author proposes it and what supports it, when they said. */
  reason: string;
  source: string;
  /** What it is about, when the application wrote it. */
  topic: string;
};

const tracking = (m: PmMark) =>
  m.type.name === "insertion" || m.type.name === "deletion";
/** Whose a mark is. */
const keyOf = (m: PmMark) =>
  authorKey({
    author: byline(m.attrs.author),
    by: byline(m.attrs.by),
    origin: originOf(m.attrs),
  });

/**
 * Each run of one author's struck and inserted text, in reading order. Text one
 * author proposed and another strikes belongs to a change of each.
 */
export function changes(doc: Node) {
  const out: Change[] = [];
  doc.descendants((node, from) => {
    const counted = new Set<string>();
    for (const mark of node.marks.filter(tracking)) {
      const key = keyOf(mark);
      const to = from + node.nodeSize;
      let change = out.findLast((c) => authorKey(c) === key);
      if (!counted.has(key) && change?.to !== from) {
        change = {
          from,
          to,
          author: byline(mark.attrs.author),
          by: byline(mark.attrs.by),
          origin: originOf(mark.attrs),
          at: stamp(mark.attrs.at).getTime(),
          removed: "",
          added: "",
          reason: note(mark.attrs.reason),
          source: note(mark.attrs.source),
          topic: note(mark.attrs.topic),
        };
        out.push(change);
      }
      counted.add(key);
      change!.to = to;
      change![mark.type.name === "deletion" ? "removed" : "added"] +=
        node.textContent;
    }
  });
  return out;
}

type Decision = "accept" | "reject";

/**
 * The changes one decision settles. Accepting an answer to a proposal settles
 * the proposal too; rejecting a proposal drops the answers to it.
 */
function settled(doc: Node, change: Change, decision: Decision) {
  const me = authorKey(change);
  const others = new Set<string>();
  doc.nodesBetween(change.from, change.to, (node) => {
    const proposed = node.marks.find((m) => m.type.name === "insertion");
    const struck = node.marks.find((m) => m.type.name === "deletion");
    if (!proposed || !struck || keyOf(proposed) === keyOf(struck)) return;
    const [mine, theirs] =
      decision === "accept" ? [struck, proposed] : [proposed, struck];
    if (keyOf(mine) === me) others.add(keyOf(theirs));
  });
  return [
    change,
    ...changes(doc).filter(
      (c) =>
        others.has(authorKey(c)) && c.from < change.to && change.from < c.to,
    ),
  ];
}

/** Whether a node goes, and which of its marks the decision removes. */
function fate(
  node: Node,
  at: number,
  list: Change[],
  decision: Decision,
): { cut: boolean; done: PmMark[] } {
  const done = node.marks.filter(
    (m) =>
      tracking(m) &&
      list.some((c) => authorKey(c) === keyOf(m) && at >= c.from && at < c.to),
  );
  const gone = decision === "accept" ? "deletion" : "insertion";
  return { cut: done.some((m) => m.type.name === gone), done };
}

const span = (list: Change[]) =>
  [
    Math.min(...list.map((c) => c.from)),
    Math.max(...list.map((c) => c.to)),
  ] as const;

/** Accepts or rejects one change inside a transaction. */
export function decideChange(
  tr: Transaction,
  change: Change,
  decision: Decision,
) {
  const list = settled(tr.doc, change, decision);
  const cut: [number, number][] = [];
  const unmark: [number, number, PmMark][] = [];
  tr.doc.nodesBetween(...span(list), (node, at) => {
    if (!node.isInline) return;
    const to = at + node.nodeSize;
    const found = fate(node, at, list, decision);
    if (found.cut) cut.push([at, to]);
    else for (const m of found.done) unmark.push([at, to, m]);
  });
  for (const [a, b, m] of unmark) tr.removeMark(a, b, m);
  for (const [a, b] of cut.reverse()) tr.delete(a, b);
  return tr;
}

/**
 * The original with one accepted change applied where it happened, so that
 * "reject all" later keeps it. Only valid while the original reads like the
 * document with every change rejected.
 */
export function acceptInto(original: Node, current: Node, change: Change) {
  const blocks = (doc: Node) => {
    const out: [Node, number][] = [];
    doc.descendants((node, at) => {
      if (node.isTextblock) out.push([node, at + 1]);
    });
    return out;
  };
  const list = settled(current, change, "accept");
  const [begin, end] = span(list);
  const here = blocks(current).findIndex(
    ([node, at]) => begin >= at && end <= at + node.content.size,
  );
  const [block, start] = blocks(current)[here]!;
  const proposed = (marks: readonly PmMark[]) =>
    marks.some((m) => m.type.name === "insertion");
  let offset = 0,
    removed = 0;
  const added: Node[] = [];
  block.forEach((node, at) => {
    const pos = start + at;
    if (pos >= end) return;
    // Proposed text was never in the original.
    if (!proposed(node.marks)) {
      if (pos < begin) offset += node.nodeSize;
      else removed += node.nodeSize;
    }
    if (pos < begin) return;
    const { cut, done } = fate(node, pos, list, "accept");
    const left = node.marks.filter((m) => !done.includes(m));
    if (!cut && !proposed(left))
      added.push(node.mark(left.filter((m) => !tracking(m))));
  });
  const from = blocks(original)[here]![1] + offset;
  return new Transform(original).replaceWith(from, from + removed, added).doc;
}

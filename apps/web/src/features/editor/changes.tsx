"use client";
import type { Editor } from "@tiptap/core";
import { Check, ChevronDown, ChevronUp, FileCheck, X } from "lucide-react";
import { Decoration } from "@tiptap/pm/view";
import { anchors } from "../overview/comment-anchors";
import { useEffect, useState } from "react";
import { Button, IconButton, Modal } from "../../shared/ui";
import { authorKey, authorMark, changes, stamp, type Change } from "./tracked";

const when = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** The marked changes, one card each, and the preview that unlocks "all". */
export function Changes({
  ed,
  oneByOne,
  decide,
  acceptAll,
  clause,
  name,
  version,
  start = 0,
}: {
  /** The change open at first. */
  start?: number;
  ed: Editor;
  /** False while some edit has no mark: then only "all" can be decided. */
  oneByOne: boolean;
  decide: (change: Change, decision: "accept" | "reject") => void;
  acceptAll: () => void;
  /** The way out when a change cannot be decided on its own. */
  /** The clause a position falls in, as the card names it. */
  clause: (at: number) => string;
  name: string;
  /** The number of the text as it is now. */
  version: number;
}) {
  const list = changes(ed.state.doc);
  const [preview, setPreview] = useState(false);
  const [picked, pick] = useState(start);
  const [confirming, confirm] = useState(false);
  const current = Math.min(picked, list.length - 1);
  useEffect(() => {
    if (!preview) return;
    const dom = ed.view.dom;
    dom.setAttribute("data-clean", "true");
    return () => {
      dom.removeAttribute("data-clean");
    };
  }, [ed, preview]);
  const from = list[current]?.from,
    to = list[current]?.to;
  // The open change is highlighted where it sits in the text.
  useEffect(() => {
    if (from === undefined || to === undefined || ed.isDestroyed) return;
    const paint = (marks: Decoration[]) =>
      ed.view.dispatch(ed.state.tr.setMeta(anchors, marks));
    paint([Decoration.inline(from, to, { class: "ed-current" })]);
    return () => {
      if (!ed.isDestroyed) paint([]);
    };
  }, [ed, from, to]);
  const clauses = list.map((c) => clause(c.from));
  // The clause of the open change and its neighbour are listed; the rest fold.
  const here = clauses[current] ?? "";
  const near =
    clauses.slice(0, current).findLast((c) => c !== here) ??
    clauses.slice(current).find((c) => c !== here);
  const listed = (i: number) => clauses[i] === here || clauses[i] === near;
  const first = list.findIndex((_, i) => listed(i)),
    last = list.findLastIndex((_, i) => listed(i));
  function fold(begin: number, end: number) {
    if (begin >= end) return null;
    const theirs = list
      .slice(begin, end)
      .every((c) => c.origin === "counterparty");
    return (
      <Button variant="link" className="ed-fold" onClick={() => show(begin)}>
        {span(clauses.slice(begin, end)) +
          plural(end - begin, "cambio", "cambios") +
          (theirs ? " de la contraparte" : "")}
      </Button>
    );
  }
  function show(index: number) {
    const next = (index + list.length) % list.length;
    pick(next);
    const at = ed.view.domAtPos(list[next]!.from + 1).node;
    (at instanceof Element ? at : at.parentElement)?.scrollIntoView({
      block: "center",
    });
  }
  return (
    <section className="ed-changes" aria-label="Cambios pendientes">
      <div className="ed-changes-head">
        <b>
          {list.length === 1
            ? "1 cambio pendiente"
            : `${list.length} cambios pendientes`}
        </b>
        <span>
          {current + 1} de {list.length}
        </span>
        <IconButton
          label="Cambio anterior"
          icon={ChevronUp}
          size="compact"
          onClick={() => show(current - 1)}
        />
        <IconButton
          label="Cambio siguiente"
          icon={ChevronDown}
          size="compact"
          onClick={() => show(current + 1)}
        />
      </div>
      <div className="between">
        <label>
          <input
            type="checkbox"
            checked={preview}
            onChange={(e) => setPreview(e.target.checked)}
          />{" "}
          Vista previa sin cambios
        </label>
        <Button
          disabled={!ed.isEditable || !preview}
          onClick={() => confirm(true)}
        >
          Aceptar todos
        </Button>
      </div>
      <small>
        {!oneByOne
          ? "Hay ediciones sin marca: acepta todos, o restaura la versión de partida en Versiones para descartarlas."
          : preview
            ? "Revisaste la vista previa: ya puedes aceptar " +
              (list.length === 1 ? "el cambio." : `los ${list.length} cambios.`)
            : "«Aceptar todos» se activa después de la vista previa."}
      </small>
      {fold(0, first)}
      <ol>
        {list.map((change, i) => {
          if (i < first || i > last) return null;
          const open = i === current;
          const who = change.author || "Sin autor";
          const where = clause(change.from);
          return (
            <li key={change.from} aria-current={open || undefined}>
              <button type="button" onClick={() => show(i)}>
                {open && change.topic ? (
                  <small className="ed-title">
                    <b>{change.topic}</b>
                    <span className="ui-avatar" aria-hidden="true">
                      {authorMark(change)}
                    </span>
                    {who + (change.at > 0 ? " · " + time(change.at) : "")}
                  </small>
                ) : (
                  <small>
                    <span className="ui-avatar" aria-hidden="true">
                      {authorMark(change)}
                    </span>
                    {[who, where, change.topic].filter(Boolean).join(" · ")}
                    {open && change.at > 0 && " · " + time(change.at)}
                  </small>
                )}
                {!open && (
                  <span>
                    {change.removed ? (
                      <>
                        <del>{change.removed.trim()}</del>
                        {" → "}
                        {change.added ? (
                          <ins>{change.added.trim()}</ins>
                        ) : (
                          "Se elimina"
                        )}
                      </>
                    ) : (
                      <>
                        {"→ "}
                        <ins>{`Inserta «${change.added.trim()}»`}</ins>
                      </>
                    )}
                  </span>
                )}
              </button>
              {open && (
                <>
                  {change.removed && (
                    <p className="ed-was">
                      <b>Antes</b>
                      {reading(ed, change, "removed")}
                    </p>
                  )}
                  {change.added && (
                    <p className="ed-now">
                      <b>Ahora</b>
                      {reading(ed, change, "added")}
                    </p>
                  )}
                  {change.reason && <p className="ed-why">{change.reason}</p>}
                  {change.source && (
                    <p className="ed-source">{change.source}</p>
                  )}
                  <div className="end">
                    <Button
                      disabled={!ed.isEditable || !oneByOne}
                      onClick={() => decide(change, "reject")}
                    >
                      Rechazar
                    </Button>
                    <Button
                      variant="primary"
                      disabled={!ed.isEditable || !oneByOne}
                      onClick={() => decide(change, "accept")}
                    >
                      Aceptar
                    </Button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {fold(last + 1, list.length)}
      {confirming && (
        <AcceptAll
          list={list}
          name={name}
          version={version}
          close={() => confirm(false)}
          accept={() => {
            confirm(false);
            acceptAll();
          }}
        />
      )}
    </section>
  );
}

/** The sentence around a change, as it was or as it would stay. */
function reading(ed: Editor, change: Change, side: "removed" | "added") {
  const at = ed.state.doc.resolve(change.from);
  const text = (from: number, to: number) => {
    let out = "";
    at.parent.nodesBetween(from, to, (node, pos) => {
      if (
        node.isText &&
        !node.marks.some((m) => /^(insertion|deletion)$/.test(m.type.name))
      )
        out += node.text!.slice(Math.max(0, from - pos), to - pos);
    });
    return out.replace(/ {2,}/g, " ");
  };
  const from = change.from - at.start(),
    to = change.to - at.start();
  const before = text(0, from),
    after = text(to, at.parent.content.size);
  const sentence =
    (before.length > 35
      ? "…" + before.slice(-35).replace(/^\S*\s+/, "")
      : before) +
    change[side] +
    (after.length > 50
      ? after.slice(0, 50).replace(/\s+\S*$/, "") + "…"
      : after);
  return sentence.replace(/ {2,}/g, " ").trim();
}

const day = new Intl.DateTimeFormat("es-MX", { dateStyle: "short" });
const hour = new Intl.DateTimeFormat("es-MX", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
/** Today only the hour is said. */
const time = (at: number) =>
  day.format(stamp(at)) === day.format(new Date())
    ? hour.format(stamp(at))
    : when.format(stamp(at));

/** "Cláusulas 6, 7 y firmas · " for the clauses of a folded run. */
function span(clauses: string[]) {
  const names = [...new Set(clauses.filter(Boolean))];
  if (!names.length) return "";
  if (names.length === 1) return names[0] + " · ";
  const short = names.map((n) =>
    n.startsWith("Cláusula ") ? n.slice(9) : n.toLowerCase(),
  );
  return (
    "Cláusulas " + short.slice(0, -1).join(", ") + " y " + short.at(-1) + " · "
  );
}

/** How many changes each person or writer has, in reading order. */
function tally(list: Change[]) {
  const by = new Map<string, Change & { n: number }>();
  for (const c of list) {
    const key = authorKey(c);
    const seen = by.get(key);
    if (seen) seen.n++;
    else by.set(key, { ...c, n: 1 });
  }
  return [...by.values()];
}
const from = ({ origin, author }: Change) =>
  origin === "counterparty"
    ? " de la contraparte"
    : author
      ? " de " + author
      : " sin autor";
const suggestions = (n: number) =>
  plural(n, "sugerencia del Agente", "sugerencias del Agente");

/** Outside Sugerir the pending changes are counted, not decided. */
export function Pending({ list }: { list: Change[] }) {
  const parts = tally(list)
    // What people propose first, the agent's suggestions last.
    .sort((a, b) => Number(a.origin === "agent") - Number(b.origin === "agent"))
    .map((c) => (c.origin === "agent" ? suggestions(c.n) : c.n + from(c)));
  return (
    <div className="ed-pending">
      <FileCheck aria-hidden="true" />
      <b>
        {list.length === 1
          ? "1 cambio pendiente"
          : `${list.length} cambios pendientes`}
      </b>
      <p>
        {parts.join(", ").replace(/, ([^,]*)$/, " y $1")}. Revísalos en Sugerir.
      </p>
    </div>
  );
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** What accepting everything does and does not do, before doing it. */
export function AcceptAll({
  list,
  name,
  version,
  accept,
  close,
}: {
  list: Change[];
  name: string;
  version: number;
  accept: () => void;
  close: () => void;
}) {
  // The Agent's proposals are named first.
  const counted = tally(list).sort(
    (a, b) => Number(b.origin === "agent") - Number(a.origin === "agent"),
  );
  const parts = counted.map((c) =>
    c.origin === "agent"
      ? suggestions(c.n)
      : plural(c.n, "cambio", "cambios") + from(c),
  );
  const all = parts.join(", ").replace(/, ([^,]*)$/, " y $1");
  return (
    <Modal
      title={
        (list.length === 1
          ? "Aceptar el cambio de "
          : `Aceptar los ${list.length} cambios de `) + name
      }
      exit={close}
    >
      <div className="ed-confirm">
        <h3>Qué sucederá</h3>
        <ul>
          <li>
            <Check aria-hidden="true" />
            {(list.length === 1 ? "Se aplica " : "Se aplican ") +
              all +
              ` en una nueva versión, v${version + 1}.`}
          </li>
          <li>
            <Check aria-hidden="true" />
            Puedes restaurar la v{version} desde Versiones.
          </li>
        </ul>
        <h3>Qué no sucederá</h3>
        <ul>
          <li>
            <X aria-hidden="true" />
            No se envía nada al cliente ni se marcan las citas como verificadas.
          </li>
        </ul>
        <div className="ed-actions">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={accept}>
            Aceptar {plural(list.length, "cambio", "cambios")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

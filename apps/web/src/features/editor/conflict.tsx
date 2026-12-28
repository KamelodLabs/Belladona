"use client";
import type { Editor } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { useEffect } from "react";
import { Button, Modal } from "../../shared/ui";
import type { EditConflict, RichText } from "../../contracts";
import { stamp } from "./tracked";

const textOf = (n: RichText): string =>
  n.text ?? n.content?.map(textOf).join("") ?? "";
/** The words of one side, without the clause title the dialog already names. */
const body = (blocks: RichText[]) => blocks.slice(1).map(textOf).join("\n");
const ago = (at: number) => {
  const s = Math.max(0, Math.round((Date.now() - stamp(at).getTime()) / 1000));
  return s < 60
    ? `hace ${s} s`
    : s < 3600
      ? `hace ${Math.round(s / 60)} min`
      : `hace ${Math.round(s / 3600)} h`;
};
export const firstName = (name: string) => name.trim().split(/\s+/)[0]!;
/** `SEGUNDA. Vigencia.` is named by its first word in the bar. */
export const shortClause = (clause: string) =>
  clause.split(/[\s.]+/)[0] || "el inicio";

export function ConflictDialog({
  conflict,
  writable,
  choose,
  see,
  close,
}: {
  conflict: EditConflict;
  writable: boolean;
  choose: (keep: "mine" | "theirs") => void;
  see: () => void;
  close: () => void;
}) {
  const sides = [
    ["La tuya", conflict.mine, conflict.at],
    ["La de " + conflict.theirsBy, conflict.theirs, conflict.theirsAt],
  ] as const;
  return (
    <Modal
      title={
        firstName(conflict.theirsBy) + " cambió esta cláusula mientras editabas"
      }
      exit={close}
    >
      <div className="ed-conflict">
        <p>
          {conflict.clause} Ninguna versión se pierde: la que no elijas queda en
          Versiones.
        </p>
        {sides.map(([who, blocks, at]) => (
          <article key={who}>
            <b>
              {who} · {ago(at)}
            </b>
            <p>{body(blocks) || "Sin esta cláusula"}</p>
          </article>
        ))}
        <Button variant="ghost" onClick={see}>
          Ver ambas en el documento
        </Button>
        <div className="ed-actions">
          <Button
            variant="ghost"
            disabled={!writable}
            onClick={() => choose("theirs")}
          >
            Conservar la suya
          </Button>
          <Button
            variant="primary"
            disabled={!writable}
            onClick={() => choose("mine")}
          >
            Conservar la mía
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const rivalKey = new PluginKey("rival");

/** Shows the other text after the clause in question. Plain text only. */
export function useRival(ed: Editor | null, conflict?: EditConflict) {
  useEffect(() => {
    if (!ed || !conflict) return;
    ed.registerPlugin(
      new Plugin({
        key: rivalKey,
        props: {
          decorations(state) {
            let at = -1,
              inside = false;
            state.doc.forEach((node, pos) => {
              const title = node.textContent.trim();
              if (title === conflict.clause) inside = true;
              else if (inside && node.type.name === "heading") inside = false;
              if (inside) at = pos + node.nodeSize;
            });
            if (at < 0) return null;
            return DecorationSet.create(state.doc, [
              Decoration.widget(at, () => {
                const el = document.createElement("aside");
                el.className = "ed-rival";
                el.contentEditable = "false";
                el.textContent =
                  "La de " + conflict.theirsBy + ": " + body(conflict.theirs);
                return el;
              }),
            ]);
          },
        },
      }),
    );
    return () => {
      if (!ed.isDestroyed) ed.unregisterPlugin(rivalKey);
    };
  }, [ed, conflict]);
}

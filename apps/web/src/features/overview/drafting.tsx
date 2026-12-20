import { useState, useRef, useEffect } from "react";
import type { Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { draftText } from "./engine";
import { Btn } from "./ui";
import { useApp } from "./store";
import type { Item } from "./model";

export function useDrafting(ed: Editor | null, doc: Item) {
  const { p } = useApp();
  const [start, capture] = useState<{ state: Editor["state"]; doc: Item }>();
  const [instruction, write] = useState("");
  const [preview, show] = useState<string>();
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function begin() {
    if (!ed?.isEditable || p.role === "Lector" || start) return;
    capture({ state: ed.state, doc });
    write("");
    show(undefined);
    fail("");
    setBusy(false);
  }
  useEffect(() => {
    if (start && ed?.isEditable) ed.view.dispatch(ed.state.tr.scrollIntoView());
  }, [start, ed]);
  if (!start || !ed) return { begin };
  const editor = ed,
    snapshot = start;
  const { from, to, $from, $to } = start.state.selection;
  const original = start.state.doc.textBetween(from, to);
  const safe =
    $from.sameParent($to) &&
    $from.parent.isTextblock &&
    (from === to ||
      ($from.parent.content.cut($from.parentOffset, $to.parentOffset)
        .childCount === 1 &&
        original.length === to - from));
  const stale =
    ed.state.doc !== start.state.doc ||
    start.doc !== doc ||
    !ed.isEditable ||
    p.role === "Lector";
  function close() {
    request.current?.abort();
    request.current = null;
    capture(undefined);
    editor.commands.focus();
  }
  async function propose() {
    if (!safe || stale || !instruction.trim() || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    fail("");
    try {
      const result = await draftText(
        p.ollama,
        instruction.trim(),
        original,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (result === original)
        fail("No se encontraron cambios. Ajusta la instrucción.");
      else show(result);
    } catch (e) {
      if (!controller.signal.aborted)
        fail(
          e instanceof TypeError
            ? "No se pudo conectar con Ollama. Revisa la conexión e intenta de nuevo."
            : e instanceof Error
              ? e.message
              : "No se pudo preparar la propuesta.",
        );
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }
  function apply() {
    if (
      stale ||
      !safe ||
      !preview?.trim() ||
      editor.state.doc !== snapshot.state.doc ||
      !editor.isEditable
    )
      return;
    const marks =
      from === to
        ? snapshot.state.storedMarks || $from.marks()
        : $from.nodeAfter?.marks;
    const tr = closeHistory(editor.state.tr);
    tr.replaceWith(from, to, editor.schema.text(preview, marks));
    editor.view.dispatch(tr.scrollIntoView());
    editor.view.dispatch(closeHistory(editor.state.tr));
    close();
  }

  const reviewing = preview !== undefined;
  const header = (
    <div className="stack revision">
      <div className="between">
        <b>{original ? "Revisar selección" : "Insertar aquí"}</b>
        <Btn onClick={close}>{reviewing ? "Rechazar" : "Cancelar"}</Btn>
      </div>
      {stale ? (
        <small role="alert">
          El documento cambió. Vuelve a seleccionar el texto.
        </small>
      ) : !safe ? (
        <small role="alert">
          Selecciona un fragmento de un solo párrafo, sin campos ni cambios de
          formato.
        </small>
      ) : null}
      {safe && original && (
        <div className="pre">
          <small>Original</small>
          {original}
        </div>
      )}
      {reviewing && <small>Propuesta</small>}
    </div>
  );
  const footer = reviewing ? (
    <div className="end">
      <Btn onClick={() => show(undefined)}>Ajustar instrucción</Btn>
      <Btn
        className="primary"
        disabled={stale || !preview.trim()}
        onClick={apply}
      >
        Aplicar propuesta
      </Btn>
    </div>
  ) : (
    <div className="stack">
      {error && <small role="alert">{error}</small>}
      <div className="between">
        <small>
          {p.ollama
            ? "Ollama · " +
              p.ollama +
              " · Se enviarán solo la instrucción y el texto seleccionado."
            : "Reglas locales, sin IA. Usa «Escribe: texto» o «Simplifica» para quitar redundancias."}
        </small>
        <Btn
          className="primary"
          disabled={stale || !safe || busy || !instruction.trim()}
          onClick={propose}
        >
          {busy ? "Preparando…" : "Ver propuesta"}
        </Btn>
      </div>
    </div>
  );
  return {
    begin,
    revision: {
      header,
      footer,
      close,
      busy,
      reviewing,
      propose,
      value: preview ?? instruction,
      change: reviewing ? show : write,
      placeholder: p.ollama
        ? "Describe el cambio"
        : "Escribe: el texto que quieres insertar",
    },
  };
}
export type Revision = ReturnType<typeof useDrafting>["revision"];

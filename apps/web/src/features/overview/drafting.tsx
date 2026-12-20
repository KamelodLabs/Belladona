import { useState, useRef, useEffect } from "react";
import type { Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { draftText } from "./engine";
import { Btn } from "./ui";
import { useApp } from "./store";
import type { Item } from "./model";

export function Drafting({
  ed,
  doc,
  exit,
}: {
  ed: Editor;
  doc: Item;
  exit: () => void;
}) {
  const { p } = useApp();
  const [start] = useState(() => ({ state: ed.state, doc }));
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
  const [instruction, write] = useState("");
  const [preview, show] = useState("");
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    input.current?.focus();
    return () => request.current?.abort();
  }, []);
  function close() {
    request.current?.abort();
    exit();
    ed.commands.focus();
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
      request.current = null;
      setBusy(false);
    }
  }
  function apply() {
    if (stale || !safe || !preview.trim() || ed.state.doc !== start.state.doc)
      return;
    const marks =
      from === to
        ? start.state.storedMarks || $from.marks()
        : $from.nodeAfter?.marks;
    const tr = closeHistory(ed.state.tr);
    tr.replaceWith(from, to, ed.schema.text(preview, marks));
    ed.view.dispatch(tr.scrollIntoView());
    close();
  }
  return (
    <form
      className="drafting stack"
      aria-label="Redacción contextual"
      onSubmit={(e) => {
        e.preventDefault();
        void propose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !preview) {
          e.preventDefault();
          void propose();
        }
      }}
    >
      <div className="between">
        <b>{original ? "Revisar selección" : "Redactar aquí"}</b>
        <Btn onClick={close}>{preview ? "Rechazar" : "Cancelar"}</Btn>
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
      {safe && (
        <>
          {original && (
            <div className="pre">
              <small>Original</small>
              {original}
            </div>
          )}
          {preview ? (
            <>
              <label>
                Propuesta
                <textarea
                  rows={3}
                  value={preview}
                  onChange={(e) => show(e.target.value)}
                />
              </label>
              <div className="end">
                <Btn onClick={() => show("")}>Ajustar instrucción</Btn>
                <Btn
                  className="primary"
                  disabled={stale || !preview.trim()}
                  onClick={apply}
                >
                  Aplicar propuesta
                </Btn>
              </div>
            </>
          ) : (
            <>
              <textarea
                ref={input}
                aria-label="Instrucción de redacción"
                rows={2}
                readOnly={busy}
                value={instruction}
                onChange={(e) => write(e.target.value)}
                placeholder={
                  p.ollama
                    ? "Describe el cambio"
                    : "Escribe: el texto que quieres insertar"
                }
              />
              <small>
                {p.ollama
                  ? "Ollama · " +
                    p.ollama +
                    " · Se enviarán solo la instrucción y el texto seleccionado."
                  : "Reglas locales, sin IA. Usa «Escribe: texto» o «Simplifica» para quitar redundancias."}
              </small>
              {error && <small role="alert">{error}</small>}
              <button
                className="primary"
                disabled={stale || busy || !instruction.trim()}
              >
                {busy ? "Preparando…" : "Ver propuesta"}
              </button>
            </>
          )}
        </>
      )}
    </form>
  );
}

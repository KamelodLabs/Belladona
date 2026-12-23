import { useAgentService } from "./service";
import { SourcePassages, type Citation } from "./source-passages";
import { ReviewChoices } from "./review-choices";
import { useState, useRef, useEffect, useLayoutEffect } from "react";
import type { Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { draftText, isLiteral, revisionWarning } from "./engine";
import { Btn } from "./ui";
import { useApp, canWriteDocument, toast } from "./store";
import type { Item } from "./model";
import { tracks } from "../editor/tracked";

// Keep the existing chat composer beside the captured range, including after
// zooming the sheet or opening the on-screen keyboard.
function useCommandPosition(
  ed: Editor | null,
  start: Start | undefined,
  parked: boolean,
) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const host = panel.current;
    if (!host || !ed || ed.isDestroyed || !start || parked) return;
    const canvas = ed.view.dom.closest(".canvas");
    if (!canvas) return;
    const editor = ed;
    const position = () => {
      if (editor.isDestroyed) return;
      const bounds = canvas.getBoundingClientRect();
      const origin = host.offsetParent?.getBoundingClientRect();
      if (!origin) return;
      const viewport = window.visualViewport;
      const top = Math.max(bounds.top, viewport?.offsetTop || 0) + 6;
      const bottom =
        Math.min(
          bounds.bottom,
          (viewport?.offsetTop || 0) + (viewport?.height || innerHeight),
        ) - 6;
      const size = editor.state.doc.content.size;
      const first = editor.view.coordsAtPos(
        Math.min(start.state.selection.from, size),
      );
      const last = editor.view.coordsAtPos(
        Math.min(start.state.selection.to, size),
      );
      const above = first.top - top - 9;
      const below = bottom - last.bottom - 9;
      const room = Math.max(above, below, 150);
      host.style.maxHeight = Math.min(bottom - top, room) + "px";
      const y =
        below >= host.offsetHeight || below >= above
          ? last.bottom + 9
          : first.top - host.offsetHeight - 9;
      host.style.top =
        Math.max(top, Math.min(y, bottom - host.offsetHeight)) -
        origin.top +
        "px";
      host.style.left =
        Math.max(
          bounds.left + 6,
          Math.min(first.left, bounds.right - host.offsetWidth - 6),
        ) -
        origin.left +
        "px";
    };
    editor.view.dispatch(editor.state.tr.scrollIntoView());
    position();
    const observer = new ResizeObserver(position);
    observer.observe(host);
    observer.observe(canvas);
    observer.observe(editor.view.dom);
    canvas.addEventListener("scroll", position);
    viewportEvents("addEventListener");
    function viewportEvents(
      action: "addEventListener" | "removeEventListener",
    ) {
      window.visualViewport?.[action]("resize", position);
      window.visualViewport?.[action]("scroll", position);
    }
    return () => {
      observer.disconnect();
      host.style.removeProperty("top");
      host.style.removeProperty("left");
      host.style.removeProperty("max-height");
      canvas.removeEventListener("scroll", position);
      viewportEvents("removeEventListener");
    };
  }, [ed, start, parked]);
  return panel;
}
type Start = { state: Editor["state"]; doc: Item; slash: boolean };

export function useDrafting(ed: Editor | null, doc: Item) {
  const { p, list, get } = useApp();
  const managed = useAgentService();
  const [citation, cite] = useState<Citation>();
  const [comparing, compare] = useState(false);
  const [start, capture] = useState<Start>();
  const [parked, park] = useState(false);
  const [adjusting, adjust] = useState(false);
  const panel = useCommandPosition(ed, start, parked);
  const [instruction, write] = useState("");
  const [preview, show] = useState<string>();
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function begin(slash = false, source = false) {
    if (start) {
      park(false);
      panel.current?.querySelector("textarea")?.focus();
      return;
    }
    if (!ed?.isEditable || p.role === "Lector") return;
    // The agent would read struck text as current: a person decides first.
    if (tracks(ed.getJSON()))
      return toast("Resuelve los cambios registrados antes de usar el agente.");
    cite(undefined);
    compare(source);
    capture({ state: ed.state, doc, slash });
    park(false);
    adjust(false);
    write("");
    show(undefined);
    fail("");
    setBusy(false);
  }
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
    (!!citation && get(citation.file.id) !== citation.file) ||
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
  function escape() {
    if (preview !== undefined) {
      if (adjusting) {
        request.current?.abort();
        request.current = null;
        setBusy(false);
        adjust(false);
        return;
      }
      park(true);
      editor.commands.focus();
      return;
    }
    if (
      snapshot.slash &&
      !instruction &&
      !busy &&
      !stale &&
      canWriteDocument(doc)
    ) {
      editor.view.dispatch(
        closeHistory(editor.state.tr)
          .insertText("/", from, to)
          .scrollIntoView(),
      );
    }
    close();
  }
  async function propose(text = instruction) {
    if (!safe || stale || !text.trim() || request.current) return;
    if (!canWriteDocument(doc))
      return toast("Verifica la versión actual antes de redactar.");
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    fail("");
    try {
      const result = await draftText(
        managed,
        text,
        original,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (result === original)
        fail("No se encontraron cambios. Ajusta la instrucción.");
      else {
        cite(undefined);
        write(text);
        show(result);
        adjust(false);
      }
    } catch (e) {
      if (!controller.signal.aborted)
        fail(
          e instanceof TypeError
            ? "El agente no está disponible. Revisa la conexión e intenta de nuevo."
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
    if (!canWriteDocument(doc))
      return toast("El documento cambió. Revisa la versión antes de aplicar.");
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

  const reviewing = preview !== undefined && !adjusting;
  const warning = reviewing ? revisionWarning(original, preview) : "";
  const localLiteral = isLiteral(instruction);
  const starters = original
    ? managed
      ? [
          ["Ortografía", "Corrige solo la ortografía y la puntuación."],
          ["Acortar", "Acorta el texto sin cambiar su alcance jurídico."],
          [
            "Aclarar obligaciones",
            "Aclara las obligaciones de cada parte sin añadir condiciones.",
          ],
        ]
      : [
          ["Simplificar", "Simplifica"],
          ["Limpiar espacios", "Limpia espacios"],
          ["Reemplazar", "Escribe: "],
        ]
    : [
        [
          "Antecedentes",
          managed
            ? "Redacta un antecedente con estos hechos: "
            : "Escribe: Antecedentes. ",
        ],
        [
          "Objeto",
          managed
            ? "Redacta la cláusula de objeto para: "
            : "Escribe: El objeto del presente acuerdo es ",
        ],
        [
          "Vigencia",
          managed
            ? "Redacta una cláusula de vigencia con estos plazos: "
            : "Escribe: La vigencia del acuerdo será de ",
        ],
      ];
  function fill(text: string) {
    fail("");
    if (original && !managed && !isLiteral(text)) {
      void propose(text);
      return;
    }
    write(text);
    const area = panel.current?.querySelector("textarea");
    area?.focus();
    requestAnimationFrame(() =>
      area?.setSelectionRange(text.length, text.length),
    );
  }
  const header = (
    <div className="stack revision">
      <div className="between">
        <b>
          {reviewing
            ? "Revisar propuesta"
            : original
              ? "Editar selección"
              : "Insertar aquí"}
        </b>
        <div className="flex">
          {snapshot.slash &&
            !instruction &&
            !stale &&
            preview === undefined && <Btn onClick={escape}>Escribir /</Btn>}
          <Btn onClick={close}>{reviewing ? "Rechazar" : "Cancelar"}</Btn>
        </div>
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
      {safe && original && !reviewing && (
        <div className="pre">
          <small>Original</small>
          {original}
        </div>
      )}
      {safe && original && doc.matter && !reviewing && !stale && !busy && (
        <SourcePassages
          initial={comparing}
          files={list("doc").filter(
            (f) =>
              f.matter === doc.matter && f.id !== doc.id && !!f.text?.trim(),
          )}
          choose={(ref) => {
            cite(ref);
            show(ref.text);
            adjust(false);
            fail("");
          }}
        />
      )}
      {reviewing && citation && !stale && (
        <small className="citationOrigin">
          Texto de referencia · {citation.file.name} · línea {citation.line}
        </small>
      )}
      {reviewing && !stale && safe && original && (
        <ReviewChoices
          parked={parked}
          editor={editor}
          from={from}
          original={original}
          value={preview}
          update={show}
        />
      )}
      {reviewing && <small>Resultado editable · sin aplicar</small>}
    </div>
  );
  const footer = reviewing ? (
    <div className="stack">
      {warning && (
        <small role="alert" className="revisionWarning">
          {warning}
        </small>
      )}
      <div className="end">
        <Btn onClick={() => adjust(true)}>Ajustar instrucción</Btn>
        <Btn
          className="primary"
          disabled={stale || !preview.trim() || preview === original}
          onClick={apply}
        >
          Aplicar propuesta
        </Btn>
      </div>
    </div>
  ) : (
    <div className="stack">
      {error && <small role="alert">{error}</small>}
      {!stale && safe && !instruction && (
        <div
          className="flex starters"
          role="group"
          aria-label={original ? "Acciones de selección" : "Iniciar texto"}
        >
          {original && !busy && (
            <Btn onClick={() => show(original)}>Editar una copia</Btn>
          )}
          {starters.map(([name, text]) => (
            <Btn key={name} onClick={() => fill(text)}>
              {name}
            </Btn>
          ))}
        </div>
      )}
      <div className="between">
        <small>
          {localLiteral
            ? "Texto literal · Sin enviar al agente."
            : managed
              ? "Al solicitar la propuesta se enviarán solo la instrucción y la selección."
              : original
                ? "Simplificar cambia expresiones como «con el objeto de» por «para»."
                : "Usa «Escribe: texto»."}
        </small>
        <Btn
          className="primary"
          disabled={stale || !safe || busy || !instruction.trim()}
          onClick={() => void propose()}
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
      panel,
      parked,
      escape,
      resume: () => park(false),
      close,
      busy,
      reviewing,
      hasSelection: !!original,
      propose,
      value: reviewing ? preview : instruction,
      change: reviewing
        ? show
        : (value: string) => {
            fail("");
            write(value);
          },
      placeholder: managed
        ? "Describe el cambio"
        : original
          ? "Escribe: texto de reemplazo"
          : "Escribe: el texto que quieres insertar",
    },
  };
}
export type Revision = ReturnType<typeof useDrafting>["revision"];

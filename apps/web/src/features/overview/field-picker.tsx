import type { Convention } from "../../contracts";
import type { Editor } from "@tiptap/react";
import { TextSelection, type Transaction } from "@tiptap/pm/state";
import { closeHistory, isHistoryTransaction } from "@tiptap/pm/history";
import { useLayoutEffect, useRef, useState } from "react";
import { Btn } from "./ui";
import { useApp } from "./store";
import { lines, type Item } from "./model";
import {
  fieldFrom,
  fieldIdentity,
  fieldKey,
  fieldNode,
  withConvention,
  fieldsOf,
  fieldTypes,
  formatField,
  linkedFields,
  prefill,
  type LegalField,
} from "./legal-fields";

export function FieldValue({
  field,
  change,
  title = "Valor del campo",
}: {
  field: LegalField;
  change: (value: string) => void;
  title?: string;
}) {
  const input = { value: field.value, "aria-label": title };
  return (
    <label>
      {title}
      {field.kind === "choice" || field.kind === "boolean" ? (
        <select {...input} onChange={(e) => change(e.target.value)}>
          <option value="">Sin completar</option>
          {field.kind === "boolean" && (
            <>
              <option value="true">Sí</option>
              <option value="false">No</option>
            </>
          )}
          {field.options?.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : (
        <input
          {...input}
          type={field.kind === "date" ? "date" : "text"}
          inputMode={
            field.kind === "currency" || field.kind === "number"
              ? "decimal"
              : undefined
          }
          onChange={(e) => change(e.target.value)}
        />
      )}
    </label>
  );
}

export type FieldTarget = { at: number; query?: string; edit?: LegalField };

export function mentionAtCaret(
  ed: Editor,
  tr: Transaction,
): FieldTarget | undefined {
  const { selection } = ed.state;
  const { $from } = selection;
  if (
    !ed.isEditable ||
    !tr.docChanged ||
    !selection.empty ||
    $from.parent.type.spec.code ||
    isHistoryTransaction(tr) ||
    tr.getMeta("paste")
  )
    return;
  const before = $from.parent.textBetween(0, $from.parentOffset, "", "\ufffc");
  const token = before.match(/(?:^|[\s([{“«])@([\p{L}\p{M}\p{N}_-]*)$/u);
  if (token)
    return { at: selection.from - token[1].length - 1, query: token[1] };
}

function place(panel: HTMLElement, ed: Editor, at: number) {
  if (ed.isDestroyed || at > ed.state.doc.content.size) return;
  const anchor = ed.view.coordsAtPos(at);
  const viewport = window.visualViewport;
  const top = (viewport?.offsetTop ?? 0) + 8;
  const left = (viewport?.offsetLeft ?? 0) + 8;
  const bottom = top + (viewport?.height ?? innerHeight) - 16;
  const right = left + (viewport?.width ?? innerWidth) - 16;
  const below = bottom - anchor.bottom - 6;
  const above = anchor.top - top - 6;
  panel.style.maxWidth = Math.max(0, right - left) + "px";
  panel.style.maxHeight =
    Math.min(bottom - top, Math.max(130, below, above)) + "px";
  const y =
    below >= panel.offsetHeight || below >= above
      ? anchor.bottom + 6
      : anchor.top - panel.offsetHeight - 6;
  panel.style.left =
    Math.max(left, Math.min(anchor.left, right - panel.offsetWidth)) + "px";
  panel.style.top =
    Math.max(top, Math.min(y, bottom - panel.offsetHeight)) + "px";
}

export function FieldPicker({
  ed,
  matter,
  convention,
  target,
  exit,
}: {
  ed: Editor;
  matter?: Item;
  convention?: Convention;
  target: FieldTarget;
  exit: () => void;
}) {
  const { get, p } = useApp();
  const { edit, query = "", at } = target;
  const panel = useRef<HTMLDivElement>(null);
  const [index, highlight] = useState(0);
  const [draft, set] = useState(edit);
  const [options, define] = useState("");
  const [error, fail] = useState("");
  const [original] = useState(ed.state.doc);
  const [selection] = useState(ed.state.selection);
  const [existing] = useState(() => fieldsOf(ed.getJSON()));
  const available = [
    ...existing,
    ...linkedFields
      .filter(
        (name) => !existing.some((f) => fieldKey(f.name) === fieldKey(name)),
      )
      .map((name): LegalField => ({
        name,
        kind: name === "Fecha" ? "date" : "text",
        value: prefill(name, matter, get(matter?.client), p.firm),
      })),
  ];
  const matches = available.filter((f) =>
    fieldKey(f.name).includes(fieldKey(query)),
  );

  function apply(chosen: LegalField, fixed = false) {
    // A new field writes as the document does.
    const field = edit
      ? chosen
      : {
          ...withConvention({ ...chosen, value: "" }, convention),
          value: chosen.value,
        };
    if (ed.isDestroyed || !ed.isEditable || p.role === "Lector") return;
    if (ed.state.doc !== original || !selection.eq(ed.state.selection))
      return fail("El documento cambió. Vuelve a abrir el campo.");
    const { state, view } = ed;
    const tr = closeHistory(state.tr);
    if (edit && fixed) {
      const value = formatField(field);
      const node = state.doc.nodeAt(at);
      if (!value || node?.type.name !== "templateVariable")
        return fail("Completa el valor antes de convertirlo en texto.");
      tr.replaceWith(
        at,
        at + node.nodeSize,
        state.schema.text(value, node.marks),
      );
    } else if (edit) {
      state.doc.descendants((node, pos) => {
        if (
          node.type.name === "templateVariable" &&
          fieldIdentity(fieldFrom(node.attrs)) === fieldIdentity(edit)
        ) {
          tr.setNodeMarkup(
            pos,
            undefined,
            { ...node.attrs, ...fieldNode(field).attrs },
            node.marks,
          );
        }
      });
    } else {
      const { $from } = state.selection;
      if (
        !$from.parent.canReplaceWith(
          $from.index(),
          $from.index(),
          state.schema.nodes.templateVariable,
        )
      )
        return fail("Coloca el cursor en un párrafo editable.");
      if (target.query !== undefined)
        tr.setSelection(TextSelection.create(state.doc, at, selection.from));
      tr.replaceSelectionWith(state.schema.nodeFromJSON(fieldNode(field)));
    }
    exit();
    view.dispatch(tr.scrollIntoView());
    view.dispatch(closeHistory(view.state.tr));
    ed.view.focus();
  }
  function create() {
    set({ name: query.trim(), kind: "text", value: "" });
  }
  function cancel() {
    exit();
    ed.view.focus();
  }
  const formOpen = !!draft;
  useLayoutEffect(() => {
    const box = panel.current!;
    const dom = ed.view.dom;
    const position = () => place(box, ed, formOpen ? at : selection.from);
    position();
    const observer = new ResizeObserver(position);
    observer.observe(box);
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    const outside = (event: Event) => {
      if (
        !box.contains(event.target as Node) &&
        (event.type !== "focusin" || !dom.contains(event.target as Node))
      )
        exit();
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, [ed, selection, at, exit, formOpen]);
  useLayoutEffect(() => {
    if (formOpen)
      panel.current
        ?.querySelector<HTMLElement>("input,select")
        ?.focus({ preventScroll: true });
  }, [formOpen]);
  useLayoutEffect(() => {
    if (draft) return;
    const dom = ed.view.dom;
    dom.setAttribute("aria-autocomplete", "list");
    dom.setAttribute("aria-controls", "fieldChoices");
    dom.setAttribute("aria-activedescendant", "choice-" + index);
    panel.current
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView({ block: "nearest" });
    const key = (e: KeyboardEvent) => {
      if (e.isComposing || ed.view.composing || e.keyCode === 229) {
        // Leave IME candidate navigation to the browser, not editor shortcuts.
        e.stopImmediatePropagation();
        return;
      }
      if (e.key === "Tab") {
        exit();
        return;
      }
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey ||
        !["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(e.key)
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape") exit();
      else if (e.key === "Enter") {
        if (matches[index]) apply(matches[index]);
        else create();
      } else {
        const count = matches.length + 1;
        highlight((index + (e.key === "ArrowDown" ? 1 : -1) + count) % count);
      }
    };
    dom.addEventListener("keydown", key, true);
    return () => {
      dom.removeEventListener("keydown", key, true);
      for (const name of [
        "aria-autocomplete",
        "aria-controls",
        "aria-activedescendant",
      ])
        dom.removeAttribute(name);
    };
  });
  const title = edit ? edit.name : "Crear campo";
  return (
    <div
      className="fieldPanel"
      ref={panel}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) {
          e.stopPropagation();
          cancel();
        }
      }}
    >
      {!draft ? (
        <>
          <div
            className="fieldChoices"
            id="fieldChoices"
            role="listbox"
            aria-label="Campos disponibles"
            onMouseDown={(e) => e.preventDefault()}
          >
            {matches.map((f, i) => (
              <Btn
                role="option"
                tabIndex={-1}
                id={"choice-" + i}
                key={f.name}
                aria-selected={index === i}
                className="between"
                onClick={() => apply(f)}
              >
                <span>{f.name}</span>
                <small>{formatField(f) || "Pendiente"}</small>
              </Btn>
            ))}
            <Btn
              role="option"
              tabIndex={-1}
              id={"choice-" + matches.length}
              aria-selected={index === matches.length}
              onClick={create}
            >
              Crear campo{query && " «" + query + "»"}
            </Btn>
          </div>
          {error && <small role="alert">{error}</small>}
        </>
      ) : (
        <form
          aria-label={title}
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const name = draft.name.trim();
            if (!name || /[{}]/.test(name))
              return fail("Escribe un nombre sin llaves.");
            if (
              available.some(
                (f) =>
                  (!edit || fieldIdentity(f) !== fieldIdentity(edit)) &&
                  fieldKey(f.name) === fieldKey(name),
              )
            )
              return fail("Ya existe este campo. Selecciónalo en la lista.");
            if (
              draft.kind === "choice" &&
              (!draft.options || draft.options.length < 2)
            )
              return fail("Escribe al menos dos opciones diferentes.");
            if (draft.value && !formatField(draft))
              return fail(
                draft.kind === "currency"
                  ? "Usa un importe con punto decimal y hasta dos decimales."
                  : "Revisa el valor del campo.",
              );
            apply({ ...draft, name, id: draft.id || crypto.randomUUID() });
          }}
        >
          <strong>{title}</strong>
          <small>
            Valor fijo en este documento. No modifica el expediente ni el
            cliente.
          </small>
          {(!edit ||
            !linkedFields.some((f) => fieldKey(f) === fieldKey(edit.name))) && (
            <label>
              Nombre del campo
              <input
                value={draft.name}
                onChange={(e) => set({ ...draft, name: e.target.value })}
              />
            </label>
          )}
          {!edit && (
            <>
              {" "}
              <label>
                Tipo de campo
                <select
                  value={draft.kind}
                  onChange={(e) =>
                    set({
                      name: draft.name,
                      kind: e.target.value as LegalField["kind"],
                      value: "",
                    })
                  }
                >
                  {Object.entries(fieldTypes).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {draft.kind === "choice" && (
                <label>
                  Opciones, una por línea
                  <textarea
                    value={options}
                    onChange={(e) => {
                      define(e.target.value);
                      set({
                        ...draft,
                        options: [...new Set(lines(e.target.value))],
                        value: "",
                      });
                    }}
                  />
                </label>
              )}
            </>
          )}
          {draft.kind === "date" && (
            <label>
              Formato de fecha
              <select
                value={draft.dateStyle || "long"}
                onChange={(e) =>
                  set({
                    ...draft,
                    dateStyle: e.target.value === "short" ? "short" : "long",
                  })
                }
              >
                <option value="long">Con mes en letras</option>
                <option value="short">Numérica</option>
              </select>
            </label>
          )}
          <FieldValue
            field={draft}
            change={(value) => {
              fail("");
              set({ ...draft, value });
            }}
          />
          <small>
            {formatField(draft) || "Sin valor, el campo quedará pendiente."}
          </small>
          {error && <small role="alert">{error}</small>}
          {edit && (
            <Btn
              disabled={!formatField(draft)}
              onClick={() => apply(draft, true)}
            >
              Convertir solo esta aparición en texto fijo
            </Btn>
          )}
          <div className="end">
            <Btn onClick={cancel}>Cancelar</Btn>
            <button className="primary">
              {edit ? "Aplicar a todo el documento" : "Insertar"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

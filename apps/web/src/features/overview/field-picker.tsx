import type { Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { useState } from "react";
import { Btn, Modal } from "./ui";
import { useApp } from "./store";
import { lines, type Item } from "./model";
import {
  fieldFrom,
  fieldKey,
  fieldNode,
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
      {field.kind === "choice" ? (
        <select {...input} onChange={(e) => change(e.target.value)}>
          <option value="">Sin completar</option>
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

export function FieldPicker({
  ed,
  matter,
  edit,
  exit,
}: {
  ed: Editor;
  matter?: Item;
  edit?: LegalField;
  exit: () => void;
}) {
  const { get, p } = useApp();
  const [query, search] = useState("");
  const [index, highlight] = useState(0);
  const [draft, set] = useState(edit);
  const [options, define] = useState("");
  const [error, fail] = useState("");
  const [original] = useState(ed.state.doc);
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
        value: prefill(name, matter, get(matter?.client)),
      })),
  ];
  const matches = available.filter((f) =>
    fieldKey(f.name).includes(fieldKey(query)),
  );

  function apply(field: LegalField) {
    if (ed.isDestroyed || !ed.isEditable || p.role === "Lector") return;
    if (ed.state.doc !== original)
      return fail("El documento cambió. Vuelve a abrir el campo.");
    const { state, view } = ed;
    const tr = closeHistory(state.tr);
    if (edit) {
      state.doc.descendants((node, pos) => {
        if (
          node.type.name === "templateVariable" &&
          fieldKey(fieldFrom(node.attrs).name) === fieldKey(field.name)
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
      tr.replaceSelectionWith(state.schema.nodeFromJSON(fieldNode(field)));
    }
    view.dispatch(tr.scrollIntoView());
    exit();
    ed.commands.focus();
  }
  function create() {
    set({ name: query.trim(), kind: "text", value: "" });
  }
  if (!draft)
    return (
      <Modal title="Insertar campo" exit={exit}>
        <div className="find">
          <input
            role="combobox"
            aria-label="Buscar campo"
            placeholder="Buscar o nombrar un campo"
            aria-expanded="true"
            aria-controls="fieldChoices"
            aria-activedescendant={
              matches.length ? "choice-" + index : undefined
            }
            value={query}
            onChange={(e) => {
              search(e.target.value);
              highlight(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter") {
                e.preventDefault();
                if (matches[index]) apply(matches[index]);
                else create();
              }
              if (matches.length && ["ArrowDown", "ArrowUp"].includes(e.key)) {
                e.preventDefault();
                const next =
                  (index + (e.key === "ArrowDown" ? 1 : -1) + matches.length) %
                  matches.length;
                highlight(next);
                document
                  .getElementById("choice-" + next)
                  ?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
        </div>
        <div
          className="fieldChoices"
          id="fieldChoices"
          role="listbox"
          aria-label="Campos disponibles"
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
              {f.name}
              <small>{formatField(f) || "Pendiente"}</small>
            </Btn>
          ))}
        </div>
        <Btn className="outline" onClick={create}>
          Crear campo
        </Btn>
        {error && <small role="alert">{error}</small>}
      </Modal>
    );
  return (
    <Modal key="field" title={edit ? draft.name : "Crear campo"} exit={exit}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const name = draft.name.trim();
          if (!name || /[{}]/.test(name))
            return fail("Escribe un nombre sin llaves.");
          if (
            !edit &&
            available.some((f) => fieldKey(f.name) === fieldKey(name))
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
          apply({ ...draft, name });
        }}
      >
        {!edit && (
          <>
            <label>
              Nombre del campo
              <input
                value={draft.name}
                onChange={(e) => set({ ...draft, name: e.target.value })}
              />
            </label>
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
        <div className="end">
          <Btn onClick={exit}>Cancelar</Btn>
          <button className="primary">
            {edit ? "Aplicar a todo el documento" : "Insertar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

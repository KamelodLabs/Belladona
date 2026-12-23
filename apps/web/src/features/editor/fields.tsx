import type { Convention } from "../../contracts";
import type { Editor } from "@tiptap/react";
import type { Node } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "../../shared/ui";
import { FieldValue } from "../overview/field-picker";
import {
  fieldFrom,
  fieldIdentity,
  fieldNode,
  withConvention,
  formatField,
  prefill,
  type LegalField,
} from "../overview/legal-fields";
import type { Item } from "../overview/model";

export type DocumentField = {
  key: string;
  field: LegalField;
  /** As the text shows it; empty while some copy lacks a value. */
  value: string;
  positions: number[];
};

/** Each field once, in the order of the text. */
export function documentFields(doc: Node): DocumentField[] {
  const found = new Map<string, DocumentField>();
  doc.descendants((node, pos) => {
    if (node.type.name !== "templateVariable") return;
    const field = fieldFrom(node.attrs),
      key = fieldIdentity(field),
      value = formatField(field) || "";
    const entry = found.get(key);
    if (!entry) found.set(key, { key, field, value, positions: [pos] });
    else {
      entry.positions.push(pos);
      if (value !== entry.value) entry.value = "";
    }
  });
  return [...found.values()];
}

/** What the matter already knows about a field; today's date is no answer. */
export const suggestion = (
  name: string,
  matter?: Item,
  client?: Item,
  firm?: string,
) =>
  name.trim().toLowerCase() === "fecha"
    ? ""
    : prefill(name, matter, client, firm);

// Selecting the field in the text is what opens its row.
function select(ed: Editor, at: number) {
  ed.commands.setNodeSelection(at);
  const dom = ed.view.nodeDOM(at);
  if (dom instanceof Element) dom.scrollIntoView({ block: "center" });
}
const selectedAt = (ed: Editor, fields: DocumentField[]) =>
  fields.findIndex((f) => f.positions.includes(ed.state.selection.from));

export function FieldsPanel({
  ed,
  title,
  writable,
  suggest,
  convention,
}: {
  ed: Editor;
  title: string;
  writable: boolean;
  suggest: (name: string) => string;
  /** How this document writes dates and amounts. */
  convention?: Convention;
}) {
  const fields = documentFields(ed.state.doc);
  const done = fields.filter((f) => f.value).length;
  const open = selectedAt(ed, fields);
  const [draft, setDraft] = useState<{ key: string; value: string }>();
  const [error, fail] = useState("");

  // The one write of this panel, behind the same gate as typing.
  function write(entry: DocumentField, value: string) {
    if (!writable || !ed.isEditable) return;
    const field = { ...withConvention(entry.field, convention), value };
    if (value.trim() && !formatField(field))
      return fail("Revisa el valor del campo.");
    fail("");
    const tr = closeHistory(ed.state.tr);
    ed.state.doc.descendants((node, pos) => {
      if (
        node.type.name === "templateVariable" &&
        fieldIdentity(fieldFrom(node.attrs)) === entry.key
      )
        tr.setNodeMarkup(
          pos,
          undefined,
          { ...node.attrs, ...fieldNode(field).attrs },
          node.marks,
        );
    });
    ed.view.dispatch(tr);
    ed.view.dispatch(closeHistory(ed.state.tr));
    setDraft(undefined);
  }

  return (
    <div className="ed-fields">
      <header>
        <h2>{title}</h2>
        <p>
          {done} de {fields.length} completos · se escriben en el documento al
          confirmar
        </p>
      </header>
      {!fields.length && <p>Inserta datos reutilizables con @ en el texto.</p>}
      <ol>
        {fields.map((entry, i) => {
          const current = open === i;
          const known = entry.value ? "" : suggest(entry.field.name);
          return (
            <li key={entry.key} aria-current={current || undefined}>
              <span aria-hidden="true">{i + 1}</span>
              {current && writable ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    write(
                      entry,
                      draft?.key === entry.key
                        ? draft.value
                        : entry.field.value,
                    );
                  }}
                >
                  <FieldValue
                    title={entry.field.name}
                    field={{
                      ...entry.field,
                      value:
                        draft?.key === entry.key
                          ? draft.value
                          : entry.field.value,
                    }}
                    change={(value) => setDraft({ key: entry.key, value })}
                  />
                  <small>Enter lo escribe en todo el documento.</small>
                  {error && <p role="alert">{error}</p>}
                </form>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => select(ed, entry.positions[0]!)}
                  >
                    <span>{entry.field.name}</span>
                    {entry.value && <b>{entry.value}</b>}
                  </button>
                  {!entry.value && (
                    <p className="ed-missing">
                      {known
                        ? "Sin respuesta · del expediente: " + known
                        : "Sin respuesta"}
                      {known && writable && (
                        <Button
                          variant="ghost"
                          onClick={() => write(entry, known)}
                        >
                          Usar
                        </Button>
                      )}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Steps through the fields from the foot of the sheet. */
export function FieldSteps({ ed }: { ed: Editor }) {
  const fields = documentFields(ed.state.doc);
  if (!fields.length) return null;
  const open = selectedAt(ed, fields);
  const empty = fields.filter((f) => !f.value).length;
  const go = (step: number) =>
    select(
      ed,
      fields[open < 0 ? 0 : (open + step + fields.length) % fields.length]!
        .positions[0]!,
    );
  return (
    <div className="ed-steps" role="group" aria-label="Campos del documento">
      <b>
        Campo {Math.max(open, 0) + 1} de {fields.length}
      </b>
      {empty > 0 && <span>{empty === 1 ? "1 vacío" : empty + " vacíos"}</span>}
      <IconButton
        label="Campo anterior"
        icon={ChevronUp}
        size="compact"
        onClick={() => go(-1)}
      />
      <IconButton
        label="Campo siguiente"
        icon={ChevronDown}
        size="compact"
        onClick={() => go(1)}
      />
    </div>
  );
}

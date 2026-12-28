// The column editor and the picker of documents to add to a review.
import { History } from "lucide-react";
import { useState } from "react";
import type { AnswerType, Document, ReviewColumn } from "../../contracts";
import { Button, Checkbox, Modal, SelectField, TextField } from "@/shared/ui";

export const typeNames: [AnswerType, string][] = [
  ["text", "Texto corto"],
  ["date", "Fecha"],
  ["amount", "Monto"],
  ["number", "Número de días"],
  ["yes_no", "Sí / No"],
  ["verdict", "Veredicto"],
  ["option", "Opción"],
];

export function ColumnEditor({
  column,
  affected,
  onCancel,
  onSave,
}: {
  column?: ReviewColumn;
  /** Cells that a new instruction leaves behind. */
  affected: number;
  onCancel: () => void;
  onSave: (
    patch: Partial<Pick<ReviewColumn, "name" | "instruction" | "type">>,
    run: boolean,
  ) => void;
}) {
  const [name, setName] = useState(column?.name ?? "");
  const [type, setType] = useState<string>(column?.type ?? "text");
  const [instruction, ask] = useState(column?.instruction ?? "");
  const patch = { name: name.trim(), type: type as AnswerType, instruction };
  const ready = !!patch.name && !!instruction.trim();
  return (
    <form
      className="tr-editor"
      aria-label={column ? "Editar columna" : "Nueva columna"}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSave(patch, true);
      }}
    >
      {column && <h2>Editar columna</h2>}
      <TextField
        label="Nombre"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <SelectField
        label="Tipo de respuesta"
        value={type}
        onChange={(e) => setType(e.target.value)}
        options={typeNames}
      />
      <label className="tr-instruction">
        Instrucción
        <textarea value={instruction} onChange={(e) => ask(e.target.value)} />
      </label>
      {!!column && !!affected && (
        <div className="tr-warning">
          <History aria-hidden="true" />
          <b>{affected} celdas quedarán desactualizadas</b>
          <p>
            Se vuelven a responder al ejecutar la columna. La celda editada a
            mano se conserva y solo se marca; las verificadas vuelven a «Sin
            verificar».
          </p>
        </div>
      )}
      <div className="tr-editor-foot">
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button disabled={!ready} onClick={() => onSave(patch, false)}>
          Solo guardar
        </Button>
        <Button variant="primary" type="submit" disabled={!ready}>
          Guardar y ejecutar
        </Button>
      </div>
    </form>
  );
}

export function DocumentPicker({
  docs,
  onClose,
  onAdd,
}: {
  docs: Document[];
  onClose: () => void;
  onAdd: (ids: string[]) => void;
}) {
  const [ids, set] = useState<string[]>([]);
  return (
    <Modal title="Añadir documentos" exit={onClose}>
      <div className="tr-pickdocs">
        {docs.map((d) => (
          <Checkbox
            key={d.id}
            label={d.name}
            disabled={!d.text?.trim()}
            checked={ids.includes(d.id)}
            onChange={(e) =>
              set(
                e.target.checked
                  ? [...ids, d.id]
                  : ids.filter((i) => i !== d.id),
              )
            }
          />
        ))}
        {!docs.length && <p>No hay más documentos en el expediente.</p>}
      </div>
      <div className="ui-dialog-foot">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          variant="primary"
          disabled={!ids.length}
          onClick={() => onAdd(ids)}
        >
          Añadir {ids.length || ""}
        </Button>
      </div>
    </Modal>
  );
}

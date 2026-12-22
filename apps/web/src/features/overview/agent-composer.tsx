// Composer helpers: the "/" command menu, attachment chips and the drop overlay.
import { Upload, X } from "lucide-react";
import type { Item } from "./model";

export const intents = [
  {
    label: "Analizar",
    lead: "Identifica las obligaciones, los plazos y las cláusulas que los sustentan en ",
  },
  {
    label: "Comparar",
    lead: "Compara las diferencias de alcance, plazo y responsabilidad entre ",
  },
  { label: "Redactar", lead: "Prepara un borrador para " },
  { label: "Cronología", lead: "Arma la cronología de fechas y plazos de " },
  {
    label: "Checklist",
    lead: "Prepara un checklist de verificación para ",
  },
];

/** The "/command" being typed right before the caret, if any. */
export function slashToken(value: string, caret: number) {
  const start = value.slice(0, caret).search(/\S*$/);
  const word = value.slice(start, caret);
  return word.startsWith("/")
    ? { from: start, query: word.slice(1) }
    : undefined;
}

export type SlashItem = {
  id: string;
  label: string;
  hint: string;
  run: () => void;
};

export function SlashMenu({
  id,
  items,
  active,
  choose,
}: {
  id: string;
  items: SlashItem[];
  active: number;
  choose: (item: SlashItem) => void;
}) {
  return (
    <div
      className="menu slashMenu"
      role="listbox"
      id={id}
      aria-label="Acciones"
    >
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          role="option"
          id={id + "-" + i}
          aria-selected={i === active}
          tabIndex={-1}
          // Keep the caret in the field while choosing with the pointer.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => choose(item)}
        >
          {item.label}
          <small>{item.hint}</small>
        </button>
      ))}
    </div>
  );
}

export function Attachments({
  files,
  disabled,
  remove,
}: {
  files: Item[];
  disabled: boolean;
  remove: (id: string) => void;
}) {
  return (
    <ul className="chips" aria-label="Documentos adjuntos">
      {files.map((file) => (
        <li key={file.id} className="chip">
          <span>{file.name}</span>
          <button
            type="button"
            aria-label={"Quitar " + file.name}
            data-tip={"Quitar " + file.name}
            disabled={disabled}
            onClick={() => remove(file.id)}
          >
            <X aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function DropOverlay() {
  return (
    <div className="dropOverlay" aria-hidden="true">
      <Upload />
      Suelta los archivos para adjuntarlos
    </div>
  );
}

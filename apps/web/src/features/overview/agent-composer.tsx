// Composer helpers: attachment chips and the drop overlay.
import { X } from "lucide-react";
import type { Item } from "./model";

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

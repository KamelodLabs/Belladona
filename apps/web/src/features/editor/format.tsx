import { useState } from "react";
import { Button, Modal } from "../../shared/ui";
import { sizes, type Paper } from "../overview/paper";

export function FormatDialog({
  size,
  writable,
  apply,
  close,
}: {
  size: Paper["size"];
  writable: boolean;
  apply: (size: Paper["size"]) => void;
  close: () => void;
}) {
  const [chosen, choose] = useState(size);
  return (
    <Modal title="Formato del documento" exit={close}>
      <div className="ed-confirm">
        <fieldset className="ed-sizes" disabled={!writable}>
          <legend>Tamaño de página</legend>
          {Object.keys(sizes).map((name) => (
            <label key={name}>
              <input
                type="radio"
                name="page-size"
                value={name}
                checked={chosen === name}
                onChange={() => choose(name as Paper["size"])}
              />
              <span>{name}</span>
            </label>
          ))}
        </fieldset>
        <div className="ed-actions">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!writable}
            onClick={() => apply(chosen)}
          >
            Aplicar
          </Button>
        </div>
      </div>
    </Modal>
  );
}

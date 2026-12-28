import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button, Modal, Radio } from "../../shared/ui";
import type { Item } from "../overview/model";
import { word } from "../overview/files";
import { download } from "../overview/store";
import { downloadName } from "./name";

const formats = [
  [
    "docx",
    "DOCX con control de cambios y comentarios",
    "Los cambios salen como revisiones de Word; la contraparte puede aceptarlos o rechazarlos.",
    "Exportar DOCX",
  ],
  [
    "clean",
    "PDF limpio",
    "Texto como quedaría al aceptar todo. No incluye comentarios.",
    "Exportar PDF",
  ],
  [
    "marked",
    "PDF con marcas",
    "Inserciones y eliminaciones visibles. No incluye comentarios internos.",
    "Exportar PDF",
  ],
] as const;

export function ExportDialog({
  doc,
  version,
  changes,
  fields,
  blocked,
  seeChanges,
  seeFields,
  close,
}: {
  doc: Item;
  version: number;
  changes: number;
  fields: number;
  blocked: string;
  seeChanges: () => void;
  seeFields: () => void;
  close: () => void;
}) {
  const [format, choose] = useState<string>("docx");
  const action = formats.find(([key]) => key === format)![3];
  const see = (show: () => void) => () => {
    close();
    show();
  };
  function run() {
    if (format === "docx") {
      download(downloadName(doc.name) + ".docx", word(doc));
      return close();
    }
    // The browser prints the sheet; this only says which text it shows.
    document.documentElement.dataset.print = format;
    addEventListener(
      "afterprint",
      () => delete document.documentElement.dataset.print,
      { once: true },
    );
    close();
    requestAnimationFrame(() => print());
  }
  return (
    <Modal
      title={`Exportar ${doc.title || doc.name.replace(/\.docx$/i, "")} · v${version}`}
      exit={close}
    >
      <div className="ed-export">
        {(changes > 0 || fields > 0) && (
          <div className="ed-warning">
            <b>
              <TriangleAlert aria-hidden="true" />
              El documento aún no está terminado
            </b>
            {changes > 0 && (
              <p>
                {changes} {changes === 1 ? "cambio" : "cambios"} sin resolver
                <Button variant="link" onClick={see(seeChanges)}>
                  Ver cambios
                </Button>
              </p>
            )}
            {fields > 0 && (
              <p>
                {fields} {fields === 1 ? "campo vacío" : "campos vacíos"}
                <Button variant="link" onClick={see(seeFields)}>
                  Ver campos
                </Button>
              </p>
            )}
          </div>
        )}
        <fieldset>
          <legend>Formato</legend>
          {formats.map(([key, name, detail]) => (
            <div key={key} className="ed-choice" data-on={key === format}>
              <Radio
                label={name}
                name="export-format"
                aria-describedby={"export-" + key}
                checked={key === format}
                onChange={() => choose(key)}
              />
              <p id={"export-" + key}>
                {key === "docx" && changes > 1
                  ? detail.replace("Los cambios", `Los ${changes} cambios`)
                  : detail}
              </p>
            </div>
          ))}
        </fieldset>
        <p>Exportar no acepta ni rechaza cambios en el documento.</p>
        {blocked && (
          <p role="alert">
            {blocked}{" "}
            {changes === 0 && blocked.includes("Aceptar todos") && (
              <Button variant="link" onClick={see(seeChanges)}>
                Ver cambios
              </Button>
            )}
          </p>
        )}
        <div className="ed-actions">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!!blocked} onClick={run}>
            {action}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

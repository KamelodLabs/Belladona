import { importFiles } from "./files";
import { FileText, Plus, Upload, ExternalLink } from "lucide-react";
import { type Item } from "./model";
import { A, Btn } from "./ui";
import { open, visit } from "./store";

// Other documents of the matter: consult them beside the page, open or import.
export function SourcesPanel({
  doc,
  others,
  writable,
  consult,
}: {
  doc: Item;
  others: Item[];
  writable: boolean;
  consult: (id: string) => void;
}) {
  return (
    <div className="stageBody">
      <h2>En este expediente</h2>
      <p>Consulta una fuente junto a la hoja sin cambiar de archivo.</p>
      {others.map((f) => (
        <div className="sourceRow" key={f.id}>
          <button
            draggable
            onDragStart={(e) => e.dataTransfer.setData("doc", f.id)}
            onClick={() => consult(f.id)}
          >
            <FileText />
            {f.name}
          </button>
          <Btn label={"Abrir documento: " + f.name} onClick={() => visit(f)}>
            <ExternalLink />
          </Btn>
        </div>
      ))}
      {!others.length && <p>No hay otros documentos.</p>}
      {doc.matter && <A to={"/studio/" + doc.matter}>Gestionar documentos</A>}
      {writable && (
        <>
          <Btn
            className="outline"
            onClick={() => open("edit", { kind: "doc", matter: doc.matter })}
          >
            <Plus /> Nuevo documento
          </Btn>
          <label className="outline upload">
            <Upload />
            Importar documentos
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg"
              onChange={(e) => {
                void importFiles(Array.from(e.target.files || []), doc.matter);
                e.target.value = "";
              }}
            />
          </label>
          <small>
            PDF, Word (.docx), texto, Markdown o imágenes JPG y PNG · 20 MB por
            archivo
          </small>
        </>
      )}
    </div>
  );
}

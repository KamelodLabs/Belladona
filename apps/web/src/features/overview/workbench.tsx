import { importFiles } from "./files";
import type { Editor } from "@tiptap/react";
import { useMemo } from "react";
import { FileText, Plus, Upload, ExternalLink } from "lucide-react";
import { type Item } from "./model";
import {
  fieldFrom,
  fieldIdentity,
  formatField,
  type LegalField,
} from "./legal-fields";
import { A, Btn } from "./ui";
import { open, visit } from "./store";

function collect(tree: Editor["state"]["doc"]) {
  const groups = new Map<
    string,
    { field: LegalField; positions: number[]; problem: boolean }
  >();
  tree.descendants((node, pos) => {
    if (node.type.name !== "templateVariable") return;
    const field = fieldFrom(node.attrs),
      key = fieldIdentity(field),
      value = formatField(field);
    const entry = groups.get(key) ?? { field, positions: [], problem: false };
    entry.positions.push(pos);
    entry.problem ||= !value || value !== formatField(entry.field);
    groups.set(key, entry);
  });
  return [...groups.values()].sort(
    (a, b) => Number(b.problem) - Number(a.problem),
  );
}

// Reusable data (fields) of the document.
export function DataPanel({
  ed,
  edit,
  insert,
}: {
  ed: Editor;
  edit: (at: number, field: LegalField) => void;
  insert: () => void;
}) {
  const tree = ed.state.doc;
  const groups = useMemo(() => collect(tree), [tree]);
  const issues = groups.filter((g) => g.problem).length;
  return (
    <div className="stageBody">
      <h2>Campos del documento</h2>
      <p>
        {groups.length
          ? issues
            ? issues + " por completar o unificar"
            : "Todos los campos tienen valor."
          : "Inserta datos reutilizables con @ en el texto."}
      </p>
      {groups.map(({ field, positions, problem }) => (
        <div className="fieldGroup" key={fieldIdentity(field)}>
          <b>{field.name}</b>
          <p>{problem ? "Revisar valor" : formatField(field)}</p>
          {positions.map((at, i) => (
            <Btn
              key={at}
              label={"Localizar " + field.name + " " + (i + 1)}
              onClick={() => {
                ed.chain().focus().setNodeSelection(at).scrollIntoView().run();
                if (ed.isEditable) edit(at, field);
              }}
            >
              {positions.length === 1 ? "Localizar" : i + 1}
            </Btn>
          ))}
        </div>
      ))}
      {ed.isEditable && (
        <Btn className="outline" onClick={insert}>
          Insertar dato
        </Btn>
      )}
      <A to="/templates">Abrir plantillas</A>
    </div>
  );
}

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

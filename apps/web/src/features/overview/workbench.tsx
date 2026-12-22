import type { Editor } from "@tiptap/react";
import { useMemo } from "react";
import {
  FileText,
  History,
  MessageSquare,
  AlertCircle,
  Check,
  BookOpen,
  Plus,
  Upload,
  ExternalLink,
  Download,
} from "lucide-react";
import { type Item } from "./model";
import {
  fieldFrom,
  fieldIdentity,
  formatField,
  type LegalField,
  pendingFields,
} from "./legal-fields";
import { A, Btn } from "./ui";
import { download, open, visit } from "./store";
import { documentJson, getFile, importFiles, word } from "./files";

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

// Everything needed before the document leaves the desk.
export function DeliveryPanel({
  doc,
  ed,
  blocked,
  show,
  preview,
  read,
}: {
  doc: Item;
  ed: Editor;
  blocked: string;
  show: (tab: string) => void;
  preview: () => void;
  read?: () => void;
}) {
  const tree = ed.state.doc;
  const groups = useMemo(() => collect(tree), [tree]);
  const issues = groups.filter((g) => g.problem).length;
  const notes = doc.notes?.filter((n) => !n.done) ?? [];
  const stop =
    blocked ||
    (pendingFields(doc) ? "Completa o unifica los campos pendientes." : "");
  return (
    <div className="stageBody">
      <h2>Preparar entrega</h2>
      <p>Se exportará el contenido actual de la hoja.</p>
      <Btn onClick={() => show("Datos")}>
        {issues ? <AlertCircle /> : <Check />}
        {issues
          ? issues === 1
            ? "1 campo por revisar"
            : issues + " campos por revisar"
          : groups.length === 1
            ? "1 campo completo"
            : groups.length + " campos completos"}
      </Btn>
      <Btn onClick={() => show("Comentarios")}>
        <MessageSquare />
        {notes.length === 1
          ? "1 pendiente interno"
          : notes.length + " pendientes internos"}
      </Btn>
      <Btn onClick={() => show("Versiones")}>
        <History />
        {doc.versions?.length === 1
          ? "1 versión guardada"
          : (doc.versions?.length || 0) + " versiones guardadas"}
      </Btn>
      {ed.isEditable && (
        <Btn onClick={() => show("Configurar página")}>
          Márgenes y numeración
        </Btn>
      )}
      <Btn onClick={preview}>
        <FileText />
        Vista previa de impresión
      </Btn>
      {read && (
        <Btn disabled={!!blocked} onClick={read}>
          <BookOpen />
          {ed.isEditable ? "Leer antes de entregar" : "Volver a la edición"}
        </Btn>
      )}
      {stop && <p role="alert">{stop}</p>}
      <small>
        Las notas internas quedan fuera. Word conserva formato básico. Para PDF
        revisa la vista de impresión.
      </small>
      <Btn
        className="primary"
        disabled={!!stop}
        onClick={() =>
          download(doc.name.replace(/\.docx$/i, "") + ".docx", word(doc))
        }
      >
        Guardar en Word
      </Btn>
      <Btn className="outline" disabled={!!stop} onClick={() => window.print()}>
        Imprimir / PDF
      </Btn>
      {doc.file && (
        <Btn onClick={() => getFile(doc, true)}>
          <Download />
          Descargar original
        </Btn>
      )}
      <details className="advancedDelivery">
        <summary>Avanzado</summary>
        <Btn
          disabled={pendingFields(doc)}
          onClick={() => download(doc.name + ".txt", doc.text || "")}
        >
          Texto
        </Btn>
        <Btn
          onClick={() =>
            download(doc.name + ".json", JSON.stringify(documentJson(doc)))
          }
        >
          Copia editable (.json)
        </Btn>
      </details>
    </div>
  );
}

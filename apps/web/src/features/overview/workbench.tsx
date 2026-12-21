import type { Editor } from "@tiptap/react";
import { useMemo } from "react";
import {
  FileText,
  FolderOpen,
  History,
  MessageSquare,
  ArrowRight,
  Check,
  AlertCircle,
  Braces,
  Send,
  BookOpen,
  PenLine,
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
import { download } from "./store";
import { word } from "./files";

import { attached } from "./comment-anchors";
export const stageNames = [
  "Escribir",
  "Datos",
  "Fuentes",
  "Revisar",
  "Entregar",
] as const;
export type Stage = (typeof stageNames)[number];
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
export function Workbench({
  activate,
  stage,
  set,
  doc,
  ed,
  others,
  close,
  source,
  panel,
  edit,
  insert,
  read,
  preview,
  review,
  save,
  blocked,
  children,
}: {
  activate: (index: number) => void;
  stage: Stage;
  set: (s: Stage) => void;
  doc: Item;
  ed: Editor;
  others: Item[];
  close: () => void;
  source: (id: string) => void;
  panel: (s: string) => void;
  edit: (at: number, field: LegalField) => void;
  insert: () => void;
  read?: () => void;
  preview: () => void;
  review: () => void;
  save: () => void;
  blocked: string;
  children: React.ReactNode;
}) {
  const tree = ed.state.doc;
  const groups = useMemo(() => collect(tree), [tree]);
  const notes = doc.notes?.filter((n) => !n.done) ?? [];
  const issues = groups.filter((g) => g.problem).length;
  const stages = [
    ["Escribir", PenLine, 0],
    ["Datos", Braces, issues],
    ["Fuentes", FolderOpen, others.length],
    ["Revisar", MessageSquare, notes.length],
    ["Entregar", Send, 0],
  ] as const;
  const last = doc.versions?.at(-1);
  const stop =
    blocked ||
    (pendingFields(doc) ? "Completa o unifica los campos pendientes." : "");
  return (
    <div className="workbench">
      <nav aria-label="Etapas del documento">
        {stages.map(([s, Icon, n]) => (
          <Btn
            key={s}
            label={"Etapa " + s}
            aria-description={n ? String(n) : undefined}
            data-count={n || undefined}
            aria-pressed={stage === s}
            onClick={() => set(s)}
          >
            <Icon />
            {s}
          </Btn>
        ))}
      </nav>
      {stage === "Escribir" ? (
        children
      ) : (
        <div className="stageBody">
          <h2>
            {stage === "Datos"
              ? "Campos del documento"
              : stage === "Fuentes"
                ? "En este expediente"
                : stage === "Revisar"
                  ? "Revisión y versiones"
                  : "Preparar entrega"}
          </h2>
          {stage === "Datos" && (
            <>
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
                        close();
                        ed.chain()
                          .focus()
                          .setNodeSelection(at)
                          .scrollIntoView()
                          .run();
                        if (ed.isEditable) edit(at, field);
                      }}
                    >
                      {positions.length === 1 ? "Localizar" : i + 1}
                    </Btn>
                  ))}
                </div>
              ))}
              {ed.isEditable && (
                <Btn
                  className="outline"
                  onClick={() => {
                    close();
                    insert();
                  }}
                >
                  Insertar dato
                </Btn>
              )}
              <A to="/templates">Abrir plantillas</A>
            </>
          )}
          {stage === "Fuentes" && (
            <>
              <p>Consulta una fuente junto a la hoja sin cambiar de archivo.</p>
              {others.map((f) => (
                <Btn
                  key={f.id}
                  onClick={() => {
                    close();
                    source(f.id);
                  }}
                >
                  <FileText />
                  {f.name}
                </Btn>
              ))}
              {!others.length && <p>Sin otros documentos.</p>}
              {doc.matter && (
                <A to={"/studio/" + doc.matter}>Gestionar documentos</A>
              )}
            </>
          )}
          {stage === "Revisar" && (
            <>
              <Btn onClick={review}>
                <BookOpen />
                Plazos e importes
              </Btn>
              <Btn onClick={() => panel("Comentarios")}>
                <MessageSquare />
                {notes.length} sin resolver
              </Btn>
              {doc.notes?.map((note, index) => {
                if (note.done) return null;
                const linked = attached(tree, note);
                return (
                  <Btn
                    key={index}
                    className="reviewJump"
                    onClick={() => {
                      close();
                      if (linked)
                        ed.chain()
                          .focus()
                          .setTextSelection({ from: note.from, to: note.to })
                          .scrollIntoView()
                          .run();
                      activate(index);
                    }}
                  >
                    <small>
                      {note.change ? "Propuesta" : "Comentario"} ·{" "}
                      {linked
                        ? note.author || "Sin autor"
                        : "Sin ancla en el texto"}
                    </small>
                    <span>{note.body}</span>
                  </Btn>
                );
              })}
              <Btn onClick={() => panel("Versiones")}>
                <History />
                Comparar o restaurar
              </Btn>
              {ed.isEditable && (
                <Btn className="outline" disabled={!!blocked} onClick={save}>
                  Nombrar versión
                </Btn>
              )}
              {last && (
                <div className="fieldGroup">
                  <small>ÚLTIMA VERSIÓN</small>
                  <b>{last.label || last.name}</b>
                  <p>
                    {last.author} ·{" "}
                    {new Date(last.at).toLocaleDateString("es-MX")}
                  </p>
                </div>
              )}
              <Btn onClick={() => set("Entregar")}>
                Preparar salida <ArrowRight />
              </Btn>
            </>
          )}
          {stage === "Entregar" && (
            <>
              <p>Se exportará el contenido actual de la hoja.</p>
              <Btn onClick={() => set("Datos")}>
                {issues ? <AlertCircle /> : <Check />}
                {issues
                  ? issues === 1
                    ? "1 campo por revisar"
                    : issues + " campos por revisar"
                  : groups.length === 1
                    ? "1 campo completo"
                    : groups.length + " campos completos"}
              </Btn>
              <Btn onClick={() => panel("Comentarios")}>
                <MessageSquare />
                {notes.length === 1
                  ? "1 pendiente interno"
                  : notes.length + " pendientes internos"}
              </Btn>
              <Btn onClick={() => panel("Versiones")}>
                <History />
                {doc.versions?.length === 1
                  ? "1 versión guardada"
                  : (doc.versions?.length || 0) + " versiones guardadas"}
              </Btn>
              {ed.isEditable && (
                <Btn onClick={() => panel("Configurar página")}>
                  Márgenes y numeración
                </Btn>
              )}
              <Btn
                onClick={() => {
                  close();
                  preview();
                }}
              >
                <FileText />
                Vista previa de impresión
              </Btn>
              {read && (
                <Btn
                  disabled={!!blocked}
                  onClick={() => {
                    close();
                    read();
                  }}
                >
                  <BookOpen />
                  {ed.isEditable
                    ? "Leer antes de entregar"
                    : "Volver a la edición"}
                </Btn>
              )}
              {stop && <p role="alert">{stop}</p>}
              <small>
                Las notas internas quedan fuera. Word conserva formato básico.
                Para PDF revisa la vista de impresión.
              </small>
              <Btn
                className="primary"
                disabled={!!stop}
                onClick={() =>
                  download(
                    doc.name.replace(/\.docx$/i, "") + ".docx",
                    word(doc),
                  )
                }
              >
                Guardar en Word
              </Btn>
              <Btn
                className="outline"
                disabled={!!stop}
                onClick={() => window.print()}
              >
                Imprimir / PDF
              </Btn>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** The documents tab of a matter: its folders, the new menu and the bulk bar. */
import {
  Download,
  FolderInput,
  MessageCircle,
  Pencil,
  Plus,
  Table2,
  Upload,
  X,
} from "lucide-react";
import { useRef } from "react";
import type { Document, Matter } from "../../contracts";
import { DocumentsTable, extension } from "../matters";
import {
  Button,
  FilterChip,
  IconButton,
  Menu,
  MenuItem,
  SearchField,
} from "@/shared/ui";
import { getFile, importFiles } from "./files";
import { fold, row } from "./model";
import { inspect, open, save, toast, update, useApp, visit } from "./store";
import { useView } from "./view";

const states = {
  Verificada: "verified",
  "Por revisar": "review",
  "Sin texto": "no_text",
  "Sin verificar": "unverified",
} as const;

export function MatterDocs({
  matter,
  folder,
  readOnly,
}: {
  matter: Matter;
  folder?: string;
  readOnly: boolean;
}) {
  const { list } = useApp();
  const [q, search] = useView<string>("docs", "");
  const [types, pickTypes] = useView<string>("docTypes", "");
  const [review, pickReview] = useView<string>("docStates", "");
  const [chosen, select] = useView<string>("docSelected", "");
  const input = useRef<HTMLInputElement>(null);
  const docs = list("doc").filter((d) => d.matter === matter.id);
  const folders = list("folder")
    .filter((f) => f.matter === matter.id && !f.parent)
    .toSorted((a, b) => a.at - b.at);
  const split = (s: string) => (s ? s.split("|") : []);
  const shown = docs.filter(
    (d) =>
      fold([d.name, d.text].join(" ")).includes(fold(q.trim())) &&
      (!types || split(types).includes(extension(d.name))) &&
      (!review ||
        split(review).some(
          (s) => states[s as keyof typeof states] === d.review,
        )),
  );
  const selected = split(chosen).filter((id) => docs.some((d) => d.id === id));
  const picked = docs.filter((d) => selected.includes(d.id));
  const upload = (files: File[], parent?: string) =>
    void importFiles(files, matter.id, parent ?? folder);
  function newReview(ids: string[]) {
    const item = row("review", "Nueva revisión", {
      ids,
      matter: matter.id,
      columns: ["Vigencia", "Renovación", "Penalización"],
    });
    save(item);
    visit(item);
  }
  async function fetchOne(d: Document) {
    try {
      await getFile(d, !!d.file);
    } catch {
      toast("No se encontró el original de " + d.name);
    }
  }
  return (
    <>
      <div className="mx-tools mx-doctools">
        <SearchField
          className="mx-search"
          label="Buscar en este expediente"
          value={q}
          set={search}
        />
        <FilterChip
          label="Tipo"
          empty="Todos"
          options={[...new Set(docs.map((d) => extension(d.name)))]}
          selected={split(types)}
          set={(v) => pickTypes(v.join("|"))}
        />
        <FilterChip
          label="Estado"
          empty="Todos"
          options={Object.keys(states)}
          selected={split(review)}
          set={(v) => pickReview(v.join("|"))}
        />
        <span className="mx-gap" />
        {!readOnly && (
          <Menu
            label="Nuevo"
            align="end"
            trigger={(props) => (
              <Button variant="primary" icon={Plus} {...props}>
                Nuevo
              </Button>
            )}
          >
            <MenuItem icon={Upload} onClick={() => input.current?.click()}>
              Subir archivos
            </MenuItem>
            <MenuItem
              icon={MessageCircle}
              onClick={() =>
                inspect(
                  "ask",
                  matter.id,
                  selected.length ? selected : undefined,
                )
              }
            >
              Nueva conversación sobre estos documentos
            </MenuItem>
            <MenuItem
              icon={Table2}
              onClick={() =>
                newReview(selected.length ? selected : docs.map((d) => d.id))
              }
            >
              Nueva revisión en tabla
            </MenuItem>
            <MenuItem
              icon={Pencil}
              onClick={() =>
                open("edit", {
                  kind: "doc",
                  matter: matter.id,
                  parent: folder,
                })
              }
            >
              Redactar documento
            </MenuItem>
          </Menu>
        )}
        <input
          ref={input}
          type="file"
          multiple
          hidden
          aria-label="Subir archivos"
          accept=".docx,.pdf,.md,.txt,.png,.jpg"
          onChange={(e) => {
            upload(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>
      {docs.length || folders.length ? (
        <DocumentsTable
          folders={folders}
          docs={shown}
          selected={selected}
          onSelected={(ids) => select(ids.join("|"))}
          onOpen={(d) => inspect("doc", d.id)}
          onDrop={upload}
          readOnly={readOnly}
          openFolder={folder}
        />
      ) : (
        <p className="mx-none">
          Aún no hay archivos. Arrástralos aquí o usa Nuevo.
        </p>
      )}
      {selected.length > 0 && (
        <div className="mx-bulk" role="toolbar" aria-label="Selección">
          <b>
            {selected.length}{" "}
            {selected.length === 1 ? "seleccionado" : "seleccionados"}
          </b>
          <Button
            variant="ghost"
            icon={Download}
            onClick={() => picked.forEach((d) => void fetchOne(d))}
          >
            Descargar
          </Button>
          {!readOnly && (
            <>
              <Menu
                label="Mover a"
                trigger={(props) => (
                  <Button variant="ghost" icon={FolderInput} {...props}>
                    Mover
                  </Button>
                )}
              >
                {[{ id: "", name: "Documentos · raíz" }, ...folders].map(
                  (f) => (
                    <MenuItem
                      key={f.id}
                      onClick={() => {
                        picked.forEach((d) =>
                          update(
                            d.id,
                            { parent: f.id || undefined },
                            "Documento movido",
                            true,
                          ),
                        );
                        select("");
                      }}
                    >
                      {f.name}
                    </MenuItem>
                  ),
                )}
              </Menu>
              <Button
                variant="ghost"
                icon={Table2}
                onClick={() => newReview(selected)}
              >
                Revisar en tabla
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            icon={MessageCircle}
            onClick={() => inspect("ask", matter.id, selected)}
          >
            Preguntar al agente
          </Button>
          <IconButton
            label="Quitar selección"
            icon={X}
            onClick={() => select("")}
          />
        </div>
      )}
    </>
  );
}

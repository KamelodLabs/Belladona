import { DeliveryMenu } from "./delivery";
import { useView } from "./view";
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  pointerWithin,
  DragOverlay,
} from "@dnd-kit/core";
import { FileRow, UpTarget } from "./file-row";
import { useRef, useState } from "react";
import { Plus, Grid2x2, Rows3, Upload, FolderPlus } from "lucide-react";
import { inspect, useApp, visit, go, save, open, update, toast } from "./store";
import { row, fold, dateLabel, type Item } from "./model";
import { A, Btn, Edit, Empty, Find, Header, Icon, Picker } from "./ui";
import { importFiles } from "./files";

export function Library() {
  return (
    <>
      <Header title="Biblioteca">
        <A to="/reviews">Revisión en tabla</A>
        <Btn className="outline" onClick={() => inspect("compare")}>
          Comparar versiones
        </Btn>
      </Header>
      <section>
        <Files />
      </section>
    </>
  );
}
export function Files({ matter }: { matter?: string }) {
  const { list, get, db, id, sub } = useApp();
  const targetFolder = get(matter ? sub : id);
  const folder =
    targetFolder?.kind === "folder" &&
    !targetFolder.trash &&
    (!matter || targetFolder.matter === matter)
      ? targetFolder
      : undefined;
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
  );
  const released = useRef<string | undefined>(undefined);
  const [drag, start] = useState<string[]>([]),
    [undo, remember] = useState<Item[]>([]),
    [removed, restore] = useState<string[]>([]);

  const [q, set] = useView<string>("query", ""),
    [grid, toggle] = useView<boolean>("grid", false),
    [ids, select] = useState<string[]>([]),
    [filter, change] = useView<string>("filter", "Todos"),
    [requestedScope, limit] = useView<string>("scope", ""),
    [busy, loading] = useState(false);
  const scope = matter || folder?.matter || requestedScope;
  const base = matter ? "/cases/" + matter + "/docs" : "/library";
  const ancestors: Item[] = [];
  for (
    let f: Item | undefined = folder;
    f && !ancestors.includes(f);
    f = get(f.parent)
  )
    ancestors.unshift(f);
  const all = db.items.filter(
    (d) =>
      ["doc", "folder"].includes(d.kind) &&
      (!scope || d.matter === scope) &&
      (!folder ||
        d.parent === folder.id ||
        (q && ancestors.length && under(d))) &&
      (folder || !d.parent || q || filter !== "Todos") &&
      fold(
        [
          d.name,
          d.text,
          get(d.matter)?.name,
          get(d.matter)?.folio,
          get(get(d.matter)?.client)?.name,
          get(d.parent)?.name,
        ].join(" "),
      ).includes(fold(q)) &&
      (filter === "Papelera" ? d.trash : !d.trash) &&
      (filter !== "Compartidos" ||
        list("share").some(
          (s) => s.ids?.includes(d.id) && s.status !== "Revocado",
        )),
  );
  function under(d: Item) {
    const seen = new Set<string>();
    while (d.parent && !seen.has(d.parent)) {
      if (d.parent === folder?.id) return true;
      seen.add(d.parent);
      const parent = get(d.parent);
      if (!parent) break;
      d = parent;
    }
    return false;
  }
  const [order, sort] = useView<string>("fileOrder", "Original");
  if (order === "Nombre")
    all.sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
  else if (order === "Versiones")
    all.sort((a, b) => (b.versions?.length || 0) - (a.versions?.length || 0));
  else if (order === "Modificación") all.sort((a, b) => b.at - a.at);
  const visible = ids.filter((id) => all.some((d) => d.id === id));
  if (visible.length !== ids.length) select(visible);
  const upload = async (files: File[]) => {
    loading(true);
    await importFiles(files, scope, folder?.id);
    loading(false);
  };
  const docs = ids.filter((i) =>
    all.some((d) => d.id === i && d.kind === "doc"),
  );
  function relocate(keys: string[], parent?: string) {
    if (db.prefs.role === "Lector")
      return toast("Tu perfil es de solo lectura");
    const dest = get(parent);
    if (parent && (!dest || dest.kind !== "folder" || dest.trash)) return;
    const moving = all.filter(
      (d) =>
        keys.includes(d.id) &&
        d.kind === "doc" &&
        !d.trash &&
        d.parent !== parent,
    );
    if (!moving.length) return;
    if (
      dest?.matter &&
      moving.some((d) => d.matter && d.matter !== dest.matter)
    )
      return toast("Elige una carpeta del mismo expediente");
    moving.forEach((d) =>
      update(
        d.id,
        { parent, matter: dest?.matter || d.matter },
        "Documento movido",
        true,
      ),
    );
    restore([]);
    remember(moving);
    select([]);
  }
  const run = (command: string) => {
    if (
      command === "trash" &&
      ids.some((i) => db.items.some((d) => d.parent === i && !d.trash))
    )
      return toast("Vacía la carpeta antes de eliminarla");
    if (command === "compare") return inspect("compare", undefined, docs);
    if (command === "review") {
      const review = row("review", "Nueva revisión", {
        ids: docs,
        matter: scope,
        columns: ["Vigencia", "Renovación", "Penalización"],
      });
      save(review);
      visit(review);
    }
    if (command === "chat") return inspect("ask", scope || undefined, docs);
    if (command === "trash" && db.prefs.role !== "Lector") {
      remember([]);
      restore(filter === "Papelera" ? [] : ids);
    }
    if (command === "trash")
      ids.forEach((i) =>
        update(i, { trash: filter !== "Papelera" }, "Biblioteca actualizada"),
      );
    select([]);
  };
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) => {
        released.current = undefined;
        const key = String(active.id);
        start(ids.includes(key) ? docs : [key]);
      }}
      onDragCancel={() => start([])}
      onDragEnd={({ over, active }) => {
        const target = released.current ?? over?.id;
        const key = String(active.id);
        if (target)
          relocate(
            ids.includes(key) ? docs : [key],
            target === "root" ? undefined : String(target),
          );
        start([]);
      }}
    >
      <DragOverlay dropAnimation={null}>
        {drag.length > 0 && (
          <div className="fileGhost">
            {drag.length > 1 ? drag.length + " documentos" : get(drag[0])?.name}
          </div>
        )}
      </DragOverlay>
      <div
        className="stack"
        onMouseUpCapture={(e) => {
          released.current = (e.target as HTMLElement).closest<HTMLElement>(
            "[data-destination]",
          )?.dataset.destination;
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void upload(Array.from(e.dataTransfer.files));
        }}
      >
        <div className="between">
          <div className="flex">
            <UpTarget id="root">
              <A to={base}>Documentos</A>
            </UpTarget>
            {folder && (
              <>
                /{" "}
                {ancestors.slice(0, -1).map((a) => (
                  <UpTarget key={a.id} id={a.id}>
                    <A to={base + "/" + a.id}>{a.name} /</A>
                  </UpTarget>
                ))}
                {folder.name}
              </>
            )}
          </div>
          <div className="flex">
            <Btn label="Alternar cuadrícula" onClick={() => toggle(!grid)}>
              {grid ? <Rows3 /> : <Grid2x2 />}
            </Btn>
            <Btn
              label="Crear carpeta"
              onClick={() =>
                open("edit", {
                  kind: "folder",
                  matter: scope,
                  parent: folder?.id,
                })
              }
            >
              <FolderPlus />
            </Btn>
            <label className="outline upload">
              <Upload />
              Subir
              <input
                type="file"
                multiple
                accept=".docx,.pdf,.md,.txt,.png,.jpg"
                onChange={(e) => {
                  void upload(Array.from(e.target.files || []));
                  e.target.value = "";
                }}
              />
            </label>
            <Btn
              className="primary"
              onClick={() =>
                open("edit", { kind: "doc", matter: scope, parent: folder?.id })
              }
            >
              <Plus />
              Documento
            </Btn>
          </div>
        </div>
        <div className="flex">
          <Find
            value={q}
            set={(v) => {
              select([]);
              set(v);
            }}
          />
          {(q ||
            filter !== "Todos" ||
            (!matter && scope !== (folder?.matter || ""))) && (
            <Btn
              onClick={() => {
                select([]);
                set("");
                change("Todos");
                limit(matter || folder?.matter || "");
              }}
            >
              Limpiar filtros
            </Btn>
          )}
          {!matter && !folder?.matter && (
            <Picker
              kind="case"
              value={scope}
              onChange={(v) => {
                select([]);
                limit(v);
              }}
              empty="Todos los expedientes"
            />
          )}
          <select
            aria-label="Orden de archivos"
            value={order}
            onChange={(e) => sort(e.target.value)}
          >
            {["Original", "Nombre", "Modificación", "Versiones"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Vista"
            value={filter}
            onChange={(e) => {
              change(e.target.value);
              select([]);
            }}
          >
            {["Todos", "Compartidos", "Papelera"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        {ids.length > 0 && (
          <div className="flex panel">
            {ids.length} seleccionados
            {ids.length < all.length && (
              <Btn onClick={() => select(all.map((d) => d.id))}>
                Seleccionar visibles
              </Btn>
            )}
            {filter !== "Papelera" && (
              <>
                <Btn disabled={!docs.length} onClick={() => run("chat")}>
                  Consultar
                </Btn>
                <Btn
                  disabled={docs.length !== 2}
                  onClick={() => run("compare")}
                >
                  Comparar
                </Btn>
                <Btn disabled={!docs.length} onClick={() => run("review")}>
                  Revisión en tabla
                </Btn>
                <Picker
                  kind="folder"
                  data={[
                    ...(folder
                      ? [{ ...folder, id: "root", name: "Documentos · raíz" }]
                      : []),
                    ...list("folder").filter(
                      (d) =>
                        d.id !== folder?.id &&
                        !ids.includes(d.id) &&
                        (!d.matter ||
                          docs.every(
                            (i) =>
                              !get(i)?.matter || get(i)?.matter === d.matter,
                          )),
                    ),
                  ]}
                  empty="Mover archivos a…"
                  value=""
                  onChange={(parent) =>
                    parent &&
                    relocate(docs, parent === "root" ? undefined : parent)
                  }
                />
              </>
            )}
            <Btn onClick={() => run("trash")}>
              {filter === "Papelera" ? "Restaurar" : "Papelera"}
            </Btn>
            <Btn onClick={() => select([])}>Cancelar</Btn>
          </div>
        )}
        {removed.some((i) => get(i)?.trash) && (
          <div className="between panel" role="status">
            En la papelera · {removed.length}
            <Btn
              onClick={() => {
                removed.forEach((i) => {
                  if (get(i)?.trash)
                    update(i, { trash: false }, "Restaurado", true);
                });
                restore([]);
                select([]);
              }}
            >
              Deshacer
            </Btn>
          </div>
        )}
        {undo.length > 0 && (
          <div className="between panel" role="status">
            Se movieron {undo.length} documentos
            <Btn
              onClick={() => {
                undo.forEach((d) =>
                  update(
                    d.id,
                    { parent: d.parent, matter: d.matter },
                    "Movimiento deshecho",
                    true,
                  ),
                );
                remember([]);
              }}
            >
              Deshacer
            </Btn>
          </div>
        )}
        <div className={grid ? "cards" : "files"}>
          {all.map((d) => (
            <FileRow
              key={d.id}
              item={d}
              open={() =>
                d.kind === "folder"
                  ? go(base + "/" + d.id)
                  : inspect("doc", d.id)
              }
              receive={(files) =>
                void importFiles(files, d.matter || scope, d.id)
              }
            >
              <input
                type="checkbox"
                aria-label={"Seleccionar " + d.name}
                checked={ids.includes(d.id)}
                onChange={(e) =>
                  select(
                    e.target.checked
                      ? [...ids, d.id]
                      : ids.filter((i) => i !== d.id),
                  )
                }
              />
              <button
                className="grow start"
                disabled={d.trash}
                onClick={() =>
                  d.kind === "folder"
                    ? go(base + "/" + d.id)
                    : inspect("doc", d.id)
                }
              >
                <Icon kind={d.kind} />
                <b className="clip">
                  {d.name}
                  <small>
                    {get(d.matter)?.name || "Biblioteca general"}
                    {get(d.matter)?.folio ? " · " + get(d.matter)?.folio : ""}
                  </small>
                  {q.trim() &&
                    d.text &&
                    fold(d.text).includes(fold(q.trim())) && (
                      <small className="matchLine">
                        {d.text
                          .split("\n")
                          .find((line) => fold(line).includes(fold(q.trim())))
                          ?.slice(0, 160)}
                      </small>
                    )}
                </b>
              </button>
              <small>
                {d.format && d.format + " · "}
                {d.size ? Math.ceil(d.size / 1024) + " KB · " : ""}
                {d.kind === "doc"
                  ? "v" + ((d.versions?.length || 0) + 1)
                  : "Carpeta"}{" "}
                · {dateLabel(d.at)}
              </small>
              <div className="flex">
                {d.trash ? (
                  <Btn
                    onClick={() => {
                      update(d.id, { trash: false }, "Restaurado");
                      select([]);
                    }}
                  >
                    Restaurar
                  </Btn>
                ) : (
                  <>
                    {d.kind === "doc" && <DeliveryMenu d={d} />}
                    <Edit d={d} />
                  </>
                )}
              </div>
            </FileRow>
          ))}
        </div>
        {busy ? (
          <p role="status">Incorporando documentos…</p>
        ) : (
          !all.length && (
            <Empty
              filtered={!!(q || filter !== "Todos")}
              title={
                q || filter !== "Todos" ? undefined : "Aún no hay archivos"
              }
              hint={
                q || filter !== "Todos"
                  ? undefined
                  : "Arrastra documentos aquí o usa Nuevo documento."
              }
            />
          )
        )}
        <small>
          Arrastra archivos aquí · PDF, DOCX, TXT, MD o imágenes · PDF con texto
          hasta 120 páginas · 20 MB por archivo. Las copias editables de Word
          conservan texto, tablas y estilos básicos.
        </small>
      </div>
    </DndContext>
  );
}

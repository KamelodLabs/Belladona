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
import { askText } from "./store";
import { useRef, useState } from "react";
import {
  Plus,
  Share2,
  ChevronRight,
  Grid2x2,
  Rows3,
  Upload,
  FolderPlus,
  Download,
  ArrowUpDown,
} from "lucide-react";
import {
  inspect,
  useApp,
  visit,
  go,
  save,
  open,
  update,
  prefs,
  toast,
} from "./store";
import { day, fold, row, dateLabel, type Item } from "./model";
import {
  A,
  Btn,
  Edit,
  Empty,
  Favorite,
  Find,
  Header,
  Icon,
  Rows,
  Picker,
} from "./ui";
import { getFile, importFiles, csv } from "./files";
import { Shared } from "./sharing";
import { Calendar } from "./tasks";

export function Records() {
  const { current, page, list, get, p, id } = useApp();
  const clients = page === "clients",
    kind = clients ? "client" : "case",
    label = clients ? "cliente" : "expediente";
  const [q, set] = useState(""),
    [tag, filter] = useState(""),
    [order, sort] = useState(""),
    [checked, check] = useState<string[]>([]),
    [status, stage] = useState("");
  if (id && current?.kind === kind) return <Detail d={current} />;
  const all = list(kind);
  const deadline = (d: Item) =>
    list("task")
      .filter((t) => t.matter === d.id && t.status !== "Hecha")
      .map((t) => t.date!)
      .sort()[0];
  const arr = all.filter(
    (d) =>
      (!tag || d.tag === tag) &&
      (!status || status === d.status) &&
      fold(
        [d.name, d.folio, d.email, d.owner, get(d.client)?.name].join(" "),
      ).includes(fold(q)),
  );
  if (order)
    arr.sort((a, b) =>
      (order === "name" ? a.name : deadline(a) || "z").localeCompare(
        order === "name" ? b.name : deadline(b) || "z",
      ),
    );
  const columns = clients
    ? ["Nombre", "Tipo", "Correo", "Teléfono", "Expedientes"]
    : ["Asunto", "Cliente", "Responsable", "Etapa", "Vencimiento"];
  const fields = (d: Item) =>
    clients
      ? [
          d.name,
          d.tag,
          d.email,
          d.phone,
          String(list("case").filter((i) => i.client === d.id).length),
        ]
      : [
          d.name,
          get(d.client)?.name,
          d.owner,
          d.status,
          dateLabel(deadline(d)),
        ];
  const views = Object.entries(p).filter(([k]) => k.startsWith(page + "-"));
  return (
    <>
      <Header title={clients ? "Clientes" : "Expedientes"}>
        <Btn className="primary" onClick={() => open("edit", { kind })}>
          <Plus />
          Nuevo {label}
        </Btn>
      </Header>
      <section className="stack">
        <div className="between">
          <div className="flex">
            <Find value={q} set={set} hint={"Buscar " + label} />
            <select
              aria-label="Tipo"
              value={tag}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">Todos los tipos</option>
              {Array.from(new Set(all.map((d) => d.tag).filter(Boolean))).map(
                (t) => (
                  <option key={t}>{t}</option>
                ),
              )}
            </select>
            {!clients && (
              <select
                aria-label="Etapa"
                value={status}
                onChange={(e) => stage(e.target.value)}
              >
                <option value="">Todas las etapas</option>
                {Array.from(new Set(all.map((d) => d.status))).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            )}
            <Btn
              title="Ordenar"
              onClick={() =>
                sort(
                  order === "name" && !clients ? "date" : order ? "" : "name",
                )
              }
            >
              <ArrowUpDown />
              {order === "date"
                ? "Vencimiento"
                : order
                  ? "Nombre"
                  : "Recientes"}
            </Btn>
          </div>
          <div className="flex">
            <Btn
              onClick={async () => {
                const n = await askText("Nombre de la vista");
                if (n)
                  prefs({
                    [page + "-" + n]: JSON.stringify([q, tag, status, order]),
                  });
              }}
            >
              Guardar vista
            </Btn>
            <Btn
              label="Exportar CSV"
              onClick={() =>
                csv(page, [
                  columns,
                  ...arr
                    .filter((d) => !checked.length || checked.includes(d.id))
                    .map((d) => fields(d).map((x) => x || "")),
                ])
              }
            >
              <Download />
            </Btn>
          </div>
        </div>
        {!!views.length && (
          <div className="flex">
            {views.map(([k, v]) => (
              <Btn
                key={k}
                className="outline"
                onClick={() => {
                  const [a, b, c, d] = JSON.parse(v);
                  set(a);
                  filter(b);
                  stage(c);
                  sort(d);
                }}
              >
                {k.slice(page.length + 1)}
              </Btn>
            ))}
          </div>
        )}
        {!!checked.length && (
          <div className="flex">
            {checked.length} seleccionados
            <Btn
              onClick={() => {
                checked.forEach((id) => update(id, { star: true }));
                check([]);
              }}
            >
              Marcar favoritos
            </Btn>
          </div>
        )}
        <div className="scroll">
          <table className="records">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todos"
                    checked={
                      !!arr.length && arr.every((d) => checked.includes(d.id))
                    }
                    onChange={(e) =>
                      check(e.target.checked ? arr.map((d) => d.id) : [])
                    }
                  />
                </th>
                {columns.map((x) => (
                  <th key={x}>{x}</th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {arr.map((d) => (
                <tr
                  className="directRow"
                  key={d.id}
                  onClick={(e) => {
                    if (
                      !(e.target as Element).closest("a,button,input,label") &&
                      !window.getSelection()?.toString()
                    )
                      go("/" + page + "/" + d.id);
                  }}
                >
                  <td>
                    <input
                      type="checkbox"
                      aria-label={"Seleccionar " + d.name}
                      checked={checked.includes(d.id)}
                      onChange={(e) =>
                        check(
                          e.target.checked
                            ? [...checked, d.id]
                            : checked.filter((i) => i !== d.id),
                        )
                      }
                    />
                  </td>
                  <td>
                    <A className="start" to={"/" + page + "/" + d.id}>
                      <Icon kind={kind} />
                      <b>
                        {d.name}
                        <small>{d.folio || d.place}</small>
                      </b>
                    </A>
                  </td>
                  {fields(d)
                    .slice(1)
                    .map((x, i) => (
                      <td key={i} data-caption={columns[i + 1]}>
                        <span
                          className={
                            !clients && i === 2
                              ? "pill"
                              : !clients &&
                                  i === 3 &&
                                  deadline(d)?.slice(0, 10) <= day()
                                ? "danger"
                                : ""
                          }
                        >
                          {x || "—"}
                        </span>
                      </td>
                    ))}
                  <td>
                    <Favorite d={d} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!arr.length && (
          <Empty>Ajusta los filtros para ver más resultados.</Empty>
        )}
        <small>
          {arr.length} de {all.length} registros
        </small>
      </section>
    </>
  );
}
function Detail({ d }: { d: Item }) {
  const { tab = "summary", get, list } = useApp();
  const client = d.kind === "client",
    base = "/cases/" + d.id;
  const tabs = [
    ["summary", "Resumen"],
    ["docs", "Documentos"],
    ["chats", "Conversaciones"],
    ["reviews", "Revisiones"],
    ["tasks", "Agenda"],
    ["activity", "Actividad"],
    ["shared", "Compartidos"],
  ];
  const docs = list("doc").filter((x) => x.matter === d.id),
    tasks = list("task")
      .filter((x) => x.matter === d.id && x.status !== "Hecha")
      .sort((a, b) => a.date!.localeCompare(b.date!));
  return (
    <>
      <Header
        title={d.name}
        back={client ? ["/clients", "Clientes"] : ["/cases", "Expedientes"]}
      >
        <Favorite d={d} />
        <Edit d={d} />
        {!client && (
          <>
            <Btn
              className="outline"
              onClick={() => open("share", { matter: d.id })}
            >
              <Share2 />
              Compartir
            </Btn>
            <A className="primary" to={"/studio/" + d.id}>
              Abrir en estudio
            </A>
          </>
        )}
      </Header>
      <section className="stack">
        <div className="flex">
          <span className="pill">{d.tag}</span>
          {d.folio} · {d.place || d.email} {d.status} {d.phone}
        </div>
        {client ? (
          <>
            <p>{d.text}</p>
            <div className="between">
              <h2>Expedientes</h2>
              <Btn
                className="primary"
                onClick={() => open("edit", { kind: "case", parent: d.id })}
              >
                Nuevo expediente
              </Btn>
            </div>
            <Rows items={list("case").filter((x) => x.client === d.id)} />
          </>
        ) : (
          <>
            <nav className="tabs">
              {tabs.map(([key, label]) => (
                <A
                  key={key}
                  className={tab === key ? "active" : ""}
                  to={base + "/" + key}
                >
                  {label}
                </A>
              ))}
            </nav>
            {tab === "summary" && (
              <div className="columns">
                <div className="stack">
                  <article>
                    <h2>Información del asunto</h2>
                    <p>
                      {d.text || "Añade los antecedentes al editar el asunto."}
                    </p>
                    <Btn
                      onClick={() => inspect("ask", d.id)}
                      className="outline"
                    >
                      Consultar al asistente <ChevronRight />
                    </Btn>
                  </article>
                  <h2>Documentos recientes</h2>
                  <Rows items={docs} limit={4} />
                  <h2>Últimos movimientos</h2>
                  <Activity id={d.id} />
                </div>
                <div className="stack">
                  <article className="stack">
                    <small>Próximo vencimiento</small>
                    {tasks[0] ? (
                      <Btn className="start" onClick={() => visit(tasks[0])}>
                        <b>
                          {tasks[0].name}
                          <small>
                            {dateLabel(tasks[0].date)} ·{" "}
                            {tasks[0].date?.slice(11)}
                          </small>
                        </b>
                      </Btn>
                    ) : (
                      "Sin tareas pendientes"
                    )}
                    <Btn
                      className="outline"
                      onClick={() =>
                        open("edit", { kind: "task", matter: d.id })
                      }
                    >
                      Añadir tarea
                    </Btn>
                  </article>
                  <article className="stack">
                    <small>Cliente</small>
                    {d.client ? (
                      <Btn onClick={() => inspect("client", d.client)}>
                        {get(d.client)?.name}
                      </Btn>
                    ) : (
                      "Sin asignar"
                    )}
                    <small>Responsable</small>
                    {d.owner}
                    <small>Acceso · {d.access || "Despacho"}</small>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!d.memory}
                        onChange={() =>
                          update(
                            d.id,
                            { memory: !d.memory },
                            "Memoria actualizada",
                          )
                        }
                      />{" "}
                      Memoria del expediente
                    </label>
                  </article>
                </div>
              </div>
            )}
            {tab === "docs" && <Files matter={d.id} />}
            {tab === "chats" && (
              <>
                <Btn onClick={() => inspect("ask", d.id)} className="primary">
                  Nueva conversación
                </Btn>
                <Rows items={list("chat").filter((x) => x.matter === d.id)} />
              </>
            )}
            {tab === "reviews" && (
              <>
                <A to={"/reviews/new/" + d.id} className="primary">
                  Nueva revisión
                </A>
                <Rows items={list("review").filter((x) => x.matter === d.id)} />
              </>
            )}
            {tab === "tasks" && <Calendar matter={d.id} />}
            {tab === "activity" && <Activity id={d.id} />}
            {tab === "shared" && <Shared matter={d.id} />}
          </>
        )}
      </section>
    </>
  );
}
export function Activity({ id }: { id?: string }) {
  const { list } = useApp();
  const events = list("event").filter((d) => !id || d.matter === id);
  return events.length ? (
    <div>
      {events.map((d) => (
        <div key={d.id} className="line">
          {d.name}
          <small>
            {d.owner} · {new Date(d.at).toLocaleString("es-MX")}
          </small>
        </div>
      ))}
    </div>
  ) : (
    <Empty>La actividad se registrará aquí.</Empty>
  );
}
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
  const folder = get(matter ? sub : id);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
  );
  const released = useRef<string | undefined>(undefined);
  const [drag, start] = useState<string[]>([]),
    [undo, remember] = useState<Item[]>([]);

  const [q, set] = useState(""),
    [grid, toggle] = useState(false),
    [ids, select] = useState<string[]>([]),
    [filter, change] = useState("Todos"),
    [scope, limit] = useState(matter || folder?.matter || ""),
    [busy, loading] = useState(false);
  const base = matter ? "/cases/" + matter + "/docs" : "/library";
  const all = db.items.filter(
    (d) =>
      ["doc", "folder"].includes(d.kind) &&
      (!scope || d.matter === scope) &&
      (!folder || d.parent === folder.id || q) &&
      (folder || !d.parent || q || filter !== "Todos") &&
      fold(d.name + " " + d.text).includes(fold(q)) &&
      (filter === "Papelera" ? d.trash : !d.trash) &&
      (filter !== "Favoritos" || d.star) &&
      (filter !== "Compartidos" ||
        list("share").some(
          (s) => s.ids?.includes(d.id) && s.status !== "Revocado",
        )),
  );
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
    if (command === "trash" || command === "star")
      ids.forEach((i) =>
        update(
          i,
          command === "trash"
            ? { trash: filter !== "Papelera" }
            : { star: true },
          "Biblioteca actualizada",
        ),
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
                {folder.parent && (
                  <UpTarget id={folder.parent}>
                    <A to={base + "/" + folder.parent}>
                      {get(folder.parent)?.name} /
                    </A>
                  </UpTarget>
                )}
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
          <Find value={q} set={set} />
          {!matter && (
            <Picker
              kind="case"
              value={scope}
              onChange={limit}
              empty="Todos los expedientes"
            />
          )}
          <select
            aria-label="Vista"
            value={filter}
            onChange={(e) => {
              change(e.target.value);
              select([]);
            }}
          >
            {["Todos", "Recientes", "Favoritos", "Compartidos", "Papelera"].map(
              (t) => (
                <option key={t}>{t}</option>
              ),
            )}
          </select>
        </div>
        {ids.length > 0 && (
          <div className="flex panel">
            {ids.length} seleccionados
            {filter !== "Papelera" && (
              <>
                <Btn onClick={() => run("star")}>Favoritos</Btn>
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
                  data={list("folder").filter((d) => !ids.includes(d.id))}
                  empty="Mover archivos a…"
                  value=""
                  onChange={(parent) => relocate(docs, parent || undefined)}
                />
              </>
            )}
            <Btn onClick={() => run("trash")}>
              {filter === "Papelera" ? "Restaurar" : "Papelera"}
            </Btn>
            <Btn onClick={() => select([])}>Cancelar</Btn>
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
                  <small>{get(d.matter)?.name || "Biblioteca general"}</small>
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
                <Favorite d={d} />
                {d.kind === "doc" && (
                  <Btn label="Descargar" onClick={() => getFile(d)}>
                    <Download />
                  </Btn>
                )}
                <Edit d={d} />
              </div>
            </FileRow>
          ))}
        </div>
        {busy ? (
          <p role="status">Incorporando documentos…</p>
        ) : (
          !all.length && <Empty>Sin archivos en esta vista</Empty>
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

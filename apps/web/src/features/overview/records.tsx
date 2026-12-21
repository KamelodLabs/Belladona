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
  setRecordStars,
} from "./store";
import {
  day,
  stages,
  fold,
  row,
  dateLabel,
  matchesRecord,
  type Item,
} from "./model";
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
import { importFiles, csv } from "./files";
import { Shared } from "./sharing";
import { Calendar } from "./tasks";

export function Records() {
  const { current, page, list, get, p, id } = useApp();
  const clients = page === "clients",
    kind = clients ? "client" : "case",
    label = clients ? "cliente" : "expediente";
  const [q, set] = useView<string>("query", ""),
    [tag, filter] = useView<string>("type", ""),
    [order, sort] = useView<string>("order", ""),
    [checked, check] = useState<string[]>([]),
    [status, stage] = useView<string>("stage", "");
  const [last, remember] = useState<
    | { type: "stage"; id: string; before?: string; after: string }
    | { type: "favorites"; changed: Item[] }
  >();
  if (id && current?.kind === kind) return <Detail d={current} />;
  const all = list(kind);
  const upcoming = new Map<string, Item>();
  for (const task of list("task"))
    if (
      task.matter &&
      task.date &&
      task.status !== "Hecha" &&
      task.date < (upcoming.get(task.matter)?.date || "z")
    )
      upcoming.set(task.matter, task);
  const deadline = (d: Item) => upcoming.get(d.id)?.date || "";
  const arr = all.filter(
    (d) =>
      (!tag || d.tag === tag) &&
      (!status || status === d.status) &&
      matchesRecord(q, d, get(d.client)),
  );
  const selected = arr.filter((d) => checked.includes(d.id));
  // A storage event in another tab can remove rows without changing our filters.
  if (selected.length !== checked.length) check(selected.map((d) => d.id));
  const canUndo =
    last?.type === "stage"
      ? all.some((d) => d.id === last.id && d.status === last.after)
      : last?.changed.every((d) => arr.includes(d));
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
        <Btn
          className="primary"
          disabled={p.role === "Lector"}
          onClick={() => open("edit", { kind })}
        >
          <Plus />
          Nuevo {label}
        </Btn>
      </Header>
      <section className="stack">
        <div className="between">
          <div className="flex">
            <Find
              value={q}
              set={(v) => {
                check([]);
                set(v);
              }}
              hint={"Buscar " + label}
            />
            <select
              aria-label="Tipo"
              value={tag}
              onChange={(e) => {
                check([]);
                filter(e.target.value);
              }}
            >
              <option value="">Todos los tipos</option>
              {Array.from(
                new Set([tag, ...all.map((d) => d.tag)].filter(Boolean)),
              ).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            {!clients && (
              <select
                aria-label="Etapa"
                value={status}
                onChange={(e) => {
                  check([]);
                  stage(e.target.value);
                }}
              >
                <option value="">Todas las etapas</option>
                {stages.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            )}
            {(q || tag || status || order) && (
              <Btn
                className="outline"
                onClick={() => {
                  check([]);
                  set("");
                  filter("");
                  stage("");
                  sort("");
                }}
              >
                Restablecer
              </Btn>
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
                if (!n) return;
                const key = page + "-" + n;
                const value = JSON.stringify([q, tag, status, order]);
                if (
                  p[key] &&
                  p[key] !== value &&
                  !(await askText(
                    "¿Reemplazar los filtros y el orden de la vista «" +
                      n +
                      "»?",
                    "",
                    true,
                  ))
                )
                  return;
                prefs({ [key]: value });
                toast("Vista guardada");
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
                  check([]);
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
        {last && canUndo && p.role !== "Lector" && (
          <div className="flex" role="status">
            {last.type === "stage"
              ? get(last.id)?.name + " · " + last.after
              : "Favoritos añadidos: " + last.changed.length}
            <Btn
              onClick={() => {
                if (last.type === "stage")
                  update(
                    last.id,
                    { status: last.before },
                    "Cambio de etapa deshecho",
                  );
                else setRecordStars(last.changed, false);
                remember(undefined);
              }}
            >
              Deshacer
            </Btn>
          </div>
        )}
        {!!selected.length && (
          <div className="flex">
            <span>
              {selected.length}{" "}
              {selected.length === 1 ? "seleccionado" : "seleccionados"}
            </span>
            <Btn
              disabled={p.role === "Lector"}
              onClick={() => {
                const changed = setRecordStars(selected, true);
                if (changed.length) remember({ type: "favorites", changed });
                else toast("La selección ya está en favoritos");
                check([]);
              }}
            >
              Marcar favoritos
            </Btn>
            <Btn onClick={() => check([])}>Cancelar</Btn>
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
                      !(e.target as Element).closest(
                        "a,button,input,label,select,option",
                      ) &&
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
                        {clients && x && (i === 1 || i === 2) ? (
                          <a
                            className="inlineLink"
                            href={i === 1 ? "mailto:" + x : "tel:" + x}
                          >
                            {x}
                          </a>
                        ) : !clients && i === 0 && d.client ? (
                          <Btn
                            className="inlineLink"
                            onClick={() => inspect("client", d.client)}
                          >
                            {x}
                          </Btn>
                        ) : !clients && i === 3 ? (
                          <Btn
                            disabled={!deadline(d) && p.role === "Lector"}
                            className={
                              deadline(d) && deadline(d).slice(0, 10) <= day()
                                ? "danger"
                                : "inlineLink"
                            }
                            onClick={() => {
                              const t = list("task").find(
                                (t) =>
                                  t.matter === d.id &&
                                  t.status !== "Hecha" &&
                                  t.date === deadline(d),
                              );
                              if (t) visit(t);
                              else open("edit", { kind: "task", matter: d.id });
                            }}
                          >
                            {deadline(d) ? x : "+ Tarea"}
                          </Btn>
                        ) : !clients && i === 2 ? (
                          <select
                            className="stageControl"
                            aria-label={"Etapa de " + d.name}
                            disabled={p.role === "Lector"}
                            value={d.status}
                            onChange={(e) => {
                              check([]);
                              remember({
                                type: "stage",
                                id: d.id,
                                before: d.status,
                                after: e.target.value,
                              });
                              update(
                                d.id,
                                { status: e.target.value },
                                "Etapa actualizada",
                              );
                            }}
                          >
                            {stages.map((t) => (
                              <option key={t}>{t}</option>
                            ))}
                          </select>
                        ) : (
                          <span>{x || "—"}</span>
                        )}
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
  const { tab = "summary", get, list, p } = useApp();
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
              disabled={p.role === "Lector"}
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
          {d.folio} {d.place} {d.status}{" "}
          {client && d.email && (
            <a className="inlineLink" href={"mailto:" + d.email}>
              {d.email}
            </a>
          )}{" "}
          {d.phone && (
            <a className="inlineLink" href={"tel:" + d.phone}>
              {d.phone}
            </a>
          )}
        </div>
        {client ? (
          <>
            <p>{d.text}</p>
            <div className="between">
              <h2>Expedientes</h2>
              <Btn
                className="primary"
                disabled={p.role === "Lector"}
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
              <div className="caseBrief">
                <div>
                  <small>Cliente</small>
                  {d.client && get(d.client) && !get(d.client)?.trash ? (
                    <A to={"/clients/" + d.client}>{get(d.client)?.name}</A>
                  ) : (
                    <b>Sin cliente</b>
                  )}
                  <small>{d.owner || "Sin responsable"}</small>
                </div>
                <div>
                  <small>Siguiente compromiso</small>
                  {tasks[0] ? (
                    <Btn onClick={() => visit(tasks[0])}>
                      {dateLabel(tasks[0].date)} · {tasks[0].date?.slice(11)}
                      <br />
                      {tasks[0].name}
                    </Btn>
                  ) : (
                    <A to={base + "/tasks"}>Revisar agenda</A>
                  )}
                </div>
                <div>
                  <small>Revisión del cliente</small>
                  <A to={base + "/shared"}>
                    {
                      list("delivery").filter(
                        (x) => x.matter === d.id && x.status === "Por revisar",
                      ).length
                    }{" "}
                    entregas pendientes
                  </A>
                </div>
              </div>
            )}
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
                  <div className="between">
                    <h2>Documentos recientes</h2>
                    <Btn
                      disabled={p.role === "Lector"}
                      onClick={() =>
                        open("edit", { kind: "doc", matter: d.id })
                      }
                    >
                      <Plus />
                      Nuevo documento
                    </Btn>
                  </div>
                  <Rows items={docs} limit={4} />
                  <h2>Últimos movimientos</h2>
                  <Activity id={d.id} />
                </div>
                <div className="stack">
                  <article className="stack">
                    <small>Agenda del asunto</small>
                    {tasks.slice(1, 4).map((t) => (
                      <Btn key={t.id} onClick={() => visit(t)}>
                        {dateLabel(t.date)} · {t.name}
                      </Btn>
                    ))}
                    <A className="inlineLink" to={base + "/tasks"}>
                      Ver agenda completa
                    </A>
                    <Btn
                      className="outline"
                      disabled={p.role === "Lector"}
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
                        disabled={p.role === "Lector"}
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
  const { list, get, tab, page } = useApp();
  const [q, set] = useView<string>("activity", "");
  const preview = page === "cases" && (!tab || tab === "summary");
  const linked = new Set<string>();
  const events = list("event").filter(
    (d) =>
      (!id || d.matter === id) &&
      fold([d.name, d.owner, get(d.matter)?.name].join(" ")).includes(
        fold(q.trim()),
      ),
  );
  return (
    <div className="stack">
      {!preview && <Find hint="Buscar en actividad" value={q} set={set} />}
      {events.slice(0, preview ? 4 : events.length).map((d) => {
        const target = get(d.parent);
        const content = (
          <span>
            {d.name}
            <small>
              {d.owner} · {new Date(d.at).toLocaleString("es-MX")}
            </small>
          </span>
        );
        if (
          !preview &&
          target &&
          !linked.has(target.id) &&
          target.id !== id &&
          (!id || target.matter === id) &&
          !target.trash &&
          ["doc", "case", "client", "chat", "task", "review", "share"].includes(
            target.kind,
          )
        ) {
          linked.add(target.id);
          return (
            <Btn
              key={d.id}
              className="start line"
              onClick={() =>
                ["doc", "case", "client", "chat"].includes(target.kind)
                  ? inspect(target.kind, target.id)
                  : visit(target)
              }
            >
              {content}
              <ChevronRight />
            </Btn>
          );
        }
        return (
          <div key={d.id} className="line">
            {content}
          </div>
        );
      })}
      {!events.length && (
        <Empty>
          {q ? "Sin coincidencias" : "La actividad se registrará aquí."}
        </Empty>
      )}
      {preview && events.length > 0 && (
        <A to={"/cases/" + id + "/activity"}>Ver toda la actividad</A>
      )}
    </div>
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
  for (let f = folder; f && !ancestors.includes(f); f = get(f.parent))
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
      (filter !== "Favoritos" || d.star) &&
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
  else if (order === "Modificación" || filter === "Recientes")
    all.sort((a, b) => b.at - a.at);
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
            {ids.length < all.length && (
              <Btn onClick={() => select(all.map((d) => d.id))}>
                Seleccionar visibles
              </Btn>
            )}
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
                    <Favorite d={d} />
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

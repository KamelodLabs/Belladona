import { useView } from "./view";
import { Files } from "./documents";
import { askText } from "./store";
import { useState } from "react";
import {
  Plus,
  Share2,
  ChevronRight,
  Download,
  ArrowUpDown,
} from "lucide-react";
import {
  inspect,
  useApp,
  visit,
  go,
  open,
  update,
  prefs,
  toast,
} from "./store";
import {
  day,
  stages,
  fold,
  dateLabel,
  matchesRecord,
  type Item,
} from "./model";
import { A, Btn, Edit, Empty, Find, Header, Icon, Rows, Tabs } from "./ui";
import { csv } from "./files";
import { dueUrgency } from "./list-state";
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
  const [last, remember] = useState<{
    type: "stage";
    id: string;
    before?: string;
    after: string;
  }>();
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
    last && all.some((d) => d.id === last.id && d.status === last.after);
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
                  : "Por fecha"}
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
            {get(last.id)?.name + " · " + last.after}
            <Btn
              onClick={() => {
                update(
                  last.id,
                  { status: last.before },
                  "Cambio de etapa deshecho",
                );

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
            <Btn onClick={() => check([])}>Cancelar</Btn>
          </div>
        )}
        <div className="scroll" hidden={!arr.length}>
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
                      <Icon kind={kind} tag={d.tag} />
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
                            className="due"
                            data-urgency={dueUrgency(deadline(d), day())}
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!arr.length && (
          <Empty
            filtered={!!(q || tag || status)}
            title={
              all.length || q || tag || status
                ? undefined
                : clients
                  ? "Aún no tienes clientes"
                  : "Aún no tienes expedientes"
            }
            hint={
              all.length || q || tag || status
                ? undefined
                : "Crea el primero para reunir documentos, tareas y conversaciones."
            }
            action={
              all.length ? (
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
                  Restablecer filtros
                </Btn>
              ) : (
                <Btn
                  className="primary"
                  disabled={p.role === "Lector"}
                  onClick={() => open("edit", { kind })}
                >
                  <Plus />
                  Crear mi primer {label}
                </Btn>
              )
            }
          />
        )}
        <small>
          {arr.length} de {all.length} registros
        </small>
      </section>
    </>
  );
}
function Detail({ d }: { d: Item }) {
  const { tab = "summary", get, list, p, query } = useApp();
  const client = d.kind === "client",
    base = "/cases/" + d.id;
  const tabs = [
    ["summary", "Resumen"],
    ["docs", "Documentos"],
    ["work", "Trabajo"],
    ["agenda", "Agenda"],
    ["activity", "Actividad"],
  ];
  // Shared links are a header action, not a tab.
  const sharing = query.get("share") === "1";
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
        <Edit d={d} />
        {!client && (
          <>
            <Btn
              className="outline"
              disabled={p.role === "Lector"}
              onClick={() => go(base + "/summary?share=1")}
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
        <div className="meta">
          {d.tag && <span className="pill">{d.tag}</span>}
          {[d.folio, d.place, d.status].filter(Boolean).map((x) => (
            <span key={x}>{x}</span>
          ))}
          {client && d.email && (
            <a className="inlineLink" href={"mailto:" + d.email}>
              {d.email}
            </a>
          )}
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
            <Tabs>
              {tabs.map(([key, label]) => (
                <A
                  key={key}
                  className={!sharing && tab === key ? "active" : ""}
                  to={base + "/" + key}
                >
                  {label}
                </A>
              ))}
            </Tabs>
            {!sharing && tab === "summary" && (
              <div className="caseBrief">
                <div>
                  <small>Cliente</small>
                  {d.client && get(d.client) && !get(d.client)?.trash ? (
                    <A to={"/clients/" + d.client}>{get(d.client)?.name}</A>
                  ) : (
                    <b>Sin cliente</b>
                  )}
                </div>
                <div>
                  <small>Responsable</small>
                  <b>{d.owner || "Sin responsable"}</b>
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
                    <span>Sin compromisos pendientes</span>
                  )}
                </div>
                <div>
                  <small>Revisión del cliente</small>
                  <A to={base + "/summary?share=1"}>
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
            {!sharing && tab === "summary" && (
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
                    <h2>Archivos del expediente</h2>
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
            {tab === "work" && (
              <>
                <h2>Conversaciones</h2>
                <Btn onClick={() => inspect("ask", d.id)} className="primary">
                  Nueva conversación
                </Btn>
                <Rows items={list("chat").filter((x) => x.matter === d.id)} />
                <h2>Revisiones</h2>
                <A to={"/reviews/new/" + d.id} className="primary">
                  Nueva revisión
                </A>
                <Rows items={list("review").filter((x) => x.matter === d.id)} />
              </>
            )}
            {tab === "agenda" && <Calendar matter={d.id} />}
            {tab === "activity" && <Activity id={d.id} />}
            {sharing && <Shared matter={d.id} />}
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

import { useState } from "react";
import {
  CalendarClock,
  ChevronRight,
  FileText,
  Check,
  Pause,
  Play,
} from "lucide-react";
import {
  dateLabel,
  day,
  fold,
  row,
  type Item,
  type Message,
  mayWrite,
} from "./model";
import {
  currentWorkspace,
  decide,
  drop,
  prefs,
  save,
  saveTogether,
  useApp,
  visit,
  update,
  toast,
  inspect,
} from "./store";
import { missingScope, type Job } from "./engine";
import { jobChanges, jobs } from "./agent-records";
import { memberOf } from "./member";
import {
  localScheduler,
  serverScheduler,
  type SchedulerPort,
} from "./scheduler-port";
import { errorMessage } from "@/shared/use-load";
import { Btn } from "./ui";
/** Stores this member's schedule. False when the profile cannot write. */
export function persist(plan: Job[]) {
  const db = currentWorkspace();
  const { put, remove } = jobChanges(db.items, memberOf(db), plan);
  if (!drop(remove)) return false;
  return (
    !put.length ||
    !!saveTogether(
      put.map((item) => ({ item: item as Item, event: "" })),
      true,
    )
  );
}
/** One command on a scheduled job: the server's, or the local schedule's. */
export async function jobCommand(
  id: string,
  run: (port: SchedulerPort) => Promise<void>,
) {
  const port =
    serverScheduler ??
    localScheduler(() => {
      const db = currentWorkspace();
      return jobs(db.items, memberOf(db));
    }, persist);
  try {
    await decide("job:" + id, () => run(port));
  } catch (error) {
    toast(errorMessage(error));
  }
}
export function jobStatus(j: Job) {
  if (!j.paused) return "Programada";
  return j.repeat === "Una vez" && j.ran ? "Completada" : "En pausa";
}
export function JobCard({ id }: { id: string }) {
  const { p, get, list, db } = useApp(),
    [editing, edit] = useState(false),
    [remove, confirm] = useState(false);
  const plan = jobs(db.items, memberOf(db)),
    j = plan.find((x) => x.id === id);
  if (!j) return <small>Programación eliminada</small>;
  function patch(change: Partial<Job>) {
    persist(plan.map((x) => (x.id === id ? { ...x, ...change } : x)));
    edit(false);
  }
  const inputs = list("doc").filter(
    (d) =>
      (!j.matter || d.matter === j.matter) &&
      (j.seen
        ? d.type !== "agent-report" && !j.seen.includes(d.id)
        : j.ids.length
          ? j.ids.includes(d.id)
          : d.type !== "agent-report"),
  );
  const blocked = missingScope(j, db.items);
  const finished = jobStatus(j) === "Completada";
  return (
    <article className="actionBox stack">
      <div className="between">
        <span className="start">
          <CalendarClock />
          {j.repeat}
        </span>
        <span className="pill">{jobStatus(j)}</span>
      </div>
      {blocked && (
        <p role="alert">
          {blocked}. Recupera el contenido original antes de ejecutar o
          reactivar.
        </p>
      )}
      {editing ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              goal = String(f.get("goal")).trim(),
              next = String(f.get("next"));
            if (goal)
              patch({
                goal,
                next,
                monthDay: new Date(next).getDate(),
                repeat: String(f.get("repeat")),
                paused: !!blocked,
              });
          }}
        >
          <label>
            Instrucciones
            <input required name="goal" defaultValue={j.goal} />
          </label>
          <label>
            Próxima ejecución
            <input
              required
              name="next"
              type="datetime-local"
              defaultValue={j.next}
            />
          </label>
          <select aria-label="Repetición" name="repeat" defaultValue={j.repeat}>
            {["Una vez", "Diaria", "Semanal", "Laborables", "Mensual"].map(
              (r) => (
                <option key={r}>{r}</option>
              ),
            )}
          </select>
          <div className="flex">
            <button className="primary">Guardar cambios</button>
            <Btn onClick={() => edit(false)}>Cancelar</Btn>
          </div>
        </form>
      ) : (
        <>
          <b>{j.goal}</b>
          <small>
            {j.reminder ? "Recordatorio en Agenda" : "Informe en Biblioteca"} ·
            Se ejecuta con el despacho abierto
          </small>
          <small>
            {get(j.matter)?.name || "Despacho"} ·{" "}
            {j.seen
              ? "Al incorporar documentos"
              : dateLabel(j.next) +
                " · " +
                j.next.slice(11) +
                " · " +
                Intl.DateTimeFormat().resolvedOptions().timeZone}
          </small>
          <details>
            <summary>Revisar alcance y resultado previsto</summary>
            <p>
              {j.reminder
                ? "Se creará una tarea en Agenda."
                : "Se guardará un informe en Biblioteca."}{" "}
              {get(j.matter)?.name || "Todo el despacho"} · Sin envío externo.
            </p>
            {!j.reminder && (
              <>
                <b>Documentos disponibles ({inputs.length})</b>
                {inputs.map((file) => (
                  <Btn key={file.id} onClick={() => inspect("doc", file.id)}>
                    {file.name}
                  </Btn>
                ))}

                {(j.matter || !j.ids.length) && (
                  <p>
                    También se incluyen las tareas pendientes del ámbito
                    indicado.
                  </p>
                )}
              </>
            )}
          </details>
          {j.result && get(j.result) && !get(j.result)?.trash && (
            <Btn className="outline" onClick={() => visit(get(j.result)!)}>
              {j.reminder ? "Ver recordatorio" : "Ver informe"} · {j.ran}
            </Btn>
          )}
          {j.runs && j.runs.length > 1 && (
            <details>
              <summary>Entregas anteriores</summary>
              {j.runs.slice(1).map((r) => (
                <Btn
                  key={r.id}
                  onClick={() => {
                    const d = get(r.id);
                    if (d) visit(d);
                  }}
                >
                  {r.at}
                </Btn>
              ))}
            </details>
          )}
          {mayWrite(p) && (
            <div className="flex">
              {!j.seen && (
                <Btn className="outline" onClick={() => edit(true)}>
                  Editar
                </Btn>
              )}
              {!finished && (
                <Btn
                  disabled={!!blocked && !!j.paused}
                  onClick={() => {
                    void jobCommand(id, (port) => port.pause(id, !j.paused));
                    edit(false);
                  }}
                >
                  {j.paused ? <Play /> : <Pause />}
                  {j.paused ? "Reactivar" : "Pausar"}
                </Btn>
              )}
              {!j.seen && (
                <Btn
                  disabled={!!blocked}
                  onClick={() => void jobCommand(id, (port) => port.start(id))}
                >
                  Ejecutar ahora
                </Btn>
              )}
              {remove ? (
                <>
                  <Btn
                    className="danger"
                    onClick={() =>
                      void jobCommand(id, (port) => port.remove(id))
                    }
                  >
                    Confirmar eliminación
                  </Btn>
                  <Btn onClick={() => confirm(false)}>Cancelar</Btn>
                </>
              ) : (
                <Btn onClick={() => confirm(true)}>Eliminar</Btn>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}
function Agenda({ ids }: { ids: string[] }) {
  const { get, p } = useApp();
  const [filter, set] = useState("Todas");
  const [undo, remember] = useState<{ id: string; status?: string }>();
  const tasks = ids.map(get).filter((t) => t && !t.trash);
  return (
    <article className="actionBox stack">
      <div className="between">
        <b>
          Agenda · {tasks.filter((t) => t?.status !== "Hecha").length}{" "}
          pendientes
        </b>
        <select
          value={filter}
          aria-label="Filtrar resultados"
          onChange={(e) => set(e.target.value)}
        >
          <option>Todas</option>
          <option>Pendientes</option>
          <option>Hechas</option>
        </select>
      </div>
      {tasks.map(
        (t) =>
          t &&
          (filter === "Todas" ||
            (filter === "Hechas") === (t.status === "Hecha")) && (
            <div key={t.id} className="start line">
              <input
                type="checkbox"
                disabled={!mayWrite(p)}
                checked={t.status === "Hecha"}
                aria-label={"Completar " + t.name}
                onChange={(e) => {
                  remember({ id: t.id, status: t.status });
                  update(
                    t.id,
                    { status: e.target.checked ? "Hecha" : "Pendiente" },
                    "Estado actualizado",
                  );
                }}
              />
              <Btn className="grow start" onClick={() => visit(t)}>
                <span>
                  {t.name}
                  <small
                    className={
                      t.status !== "Hecha" && !!t.date && t.date < day()
                        ? "danger"
                        : ""
                    }
                  >
                    {dateLabel(t.date)} · {t.date?.slice(11)} ·{" "}
                    {get(t.matter)?.name}
                  </small>
                </span>
                <ChevronRight />
              </Btn>
            </div>
          ),
      )}
      {undo && (
        <Btn
          className="outline"
          onClick={() => {
            update(undo.id, { status: undo.status }, "Cambio deshecho");
            remember(undefined);
          }}
        >
          Deshacer
        </Btn>
      )}
      {!tasks.length && <small>Sin tareas para este período.</small>}
    </article>
  );
}
function Grid({
  data,
  identity,
}: {
  data: NonNullable<Message["ui"]>;
  identity: string;
}) {
  const { p } = useApp();
  const [sort, order] = useState(0),
    [query, filter] = useState("");
  const done: number[] = JSON.parse(p[identity] || "[]");
  const rows = data.rows;
  return (
    <article className="actionBox stack">
      <div className="between">
        <b>{data.title}</b>
        {data.kind === "checklist" && (
          <small>
            {done.length} de {rows.length}
          </small>
        )}
      </div>
      {data.kind === "table" ? (
        <>
          {rows.length > 4 && (
            <input
              aria-label="Buscar en la tabla"
              placeholder="Buscar en la tabla"
              onChange={(e) => filter(e.target.value)}
            />
          )}
          <div className="answerTable">
            <table>
              <thead>
                <tr>
                  {rows[0]?.map((h, i) => (
                    <th key={i}>
                      <Btn
                        onClick={() => order(sort === i + 1 ? -(i + 1) : i + 1)}
                      >
                        {h}
                        {Math.abs(sort) === i + 1
                          ? sort > 0
                            ? " ↑"
                            : " ↓"
                          : ""}
                      </Btn>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows
                  .slice(1)
                  .filter((r) => fold(r.join(" ")).includes(fold(query)))
                  .sort((a, b) =>
                    sort
                      ? Math.sign(sort) *
                        (a[Math.abs(sort) - 1] || "").localeCompare(
                          b[Math.abs(sort) - 1] || "",
                          "es",
                          { numeric: true },
                        )
                      : 0,
                  )
                  .map((r, i) => (
                    <tr key={i}>
                      {r.map((v, k) => (
                        <td key={k} data-caption={rows[0][k]}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      ) : data.kind === "checklist" ? (
        <>
          <progress value={done.length} max={rows.length} />
          {rows.map(([label, detail], i) => (
            <label key={i} className="start line">
              <input
                type="checkbox"
                checked={done.includes(i)}
                onChange={(e) =>
                  prefs({
                    [identity]: JSON.stringify(
                      e.target.checked
                        ? [...done, i]
                        : done.filter((n) => n !== i),
                    ),
                  })
                }
              />
              <span>
                {label}
                <small>{detail}</small>
              </span>
            </label>
          ))}
        </>
      ) : (
        <ol className="answerTimeline">
          {rows.map((r, i) => (
            <li key={i}>
              <b>{r[0]}</b>
              <p>{r.slice(1).join(" · ")}</p>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
export function Response({
  msg,
  identity,
}: {
  msg: Message;
  identity: string;
}) {
  const { get, list, p } = useApp();
  const saved = list("tool").find((d) => d.parent === identity);
  const doc = get(msg.artifact);
  return (
    <div className="stack response">
      {msg.scope && get(msg.scope) && (
        <Btn className="start trail" onClick={() => inspect("case", msg.scope)}>
          {get(msg.scope)?.name}
          <ChevronRight />
        </Btn>
      )}
      {msg.job ? (
        <JobCard id={msg.job} />
      ) : msg.tasks ? (
        <Agenda ids={msg.tasks} />
      ) : msg.recall ? (
        <div className="stack">
          {msg.recall.map(
            (id) =>
              get(id) && (
                <Btn
                  key={id}
                  className="outline"
                  onClick={() => inspect("chat", id)}
                >
                  {get(id)?.name}
                </Btn>
              ),
          )}
        </div>
      ) : null}
      {msg.ui && <Grid data={msg.ui} identity={identity} />}
      {doc && (
        <Btn
          label="Abrir informe"
          className="actionBox start"
          onClick={() => visit(doc)}
        >
          <FileText />
          <span>
            {doc.name}
            <small>Documento editable · Biblioteca</small>
          </span>
          <ChevronRight />
        </Btn>
      )}
      {!msg.job && !msg.tasks && !msg.ui && !msg.recall && !doc ? (
        <div className="pre">{msg.a}</div>
      ) : (
        !msg.job && (
          <details>
            <summary>Ver texto completo</summary>
            <div className="pre">{msg.a}</div>
          </details>
        )
      )}
      {doc && (
        <div className="flex">
          {mayWrite(p) && (
            <Btn
              disabled={!!saved}
              onClick={() => {
                save(
                  row("tool", (msg.recipe || msg.q).slice(0, 60), {
                    parent: identity,
                    text: msg.recipe || msg.q,
                    tag: "Asistente",
                  }),
                  "",
                  true,
                );
                toast("Instrucciones guardadas en Skills");
              }}
            >
              {saved ? (
                <>
                  <Check />
                  Skill guardada
                </>
              ) : (
                "Guardar como skill"
              )}
            </Btn>
          )}
        </div>
      )}
    </div>
  );
}

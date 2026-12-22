import { useAgentService } from "./service";
import { jobs, persist, JobCard, jobStatus } from "./actions";
import { useEffect, useState } from "react";
import { Clock3, Settings2, X } from "lucide-react";
import type { Mutation } from "../../contracts";
import { day, row, type Item } from "./model";
import { prefs, useApp, save, download, runBatch } from "./store";
import { Modal, Btn, Picker } from "./ui";
import {
  missingScope,
  advance,
  mcp,
  report,
  type Job,
  type Remote,
} from "./engine";
import { importFiles } from "./files";
export function Orb() {
  return <span className="orb" aria-hidden="true" />;
}
export function notes(p: Record<string, string>, scope: string): string[] {
  return JSON.parse(p["notes-" + scope] || "[]");
}
function incoming(j: Job, items: Item[]) {
  return items.filter(
    (i) =>
      i.kind === "doc" &&
      !i.trash &&
      i.type !== "agent-report" &&
      (!j.matter || j.matter === i.matter) &&
      !j.seen?.includes(i.id),
  );
}
function due(j: Job, items: Item[], now: Date) {
  return (
    j.manual ||
    (!j.paused &&
      (j.seen ? incoming(j, items).length > 0 : new Date(j.next) <= now))
  );
}
export function Scheduler() {
  const { db } = useApp();
  useEffect(() => {
    if (!db.prefs.agentJobs || db.prefs.role === "Lector") return;
    function check() {
      const now = new Date();
      if (!jobs(db.prefs).some((j) => due(j, db.items, now))) return;
      void navigator.locks.request("galeeuz-schedule", () => runDue(now));
    }
    check();
    const timer = setInterval(check, 10000);
    return () => clearInterval(timer);
  }, [db]);
  return null;
}
function runDue(now: Date) {
  // The returned promise keeps the cross-tab lock until the run is stored.
  return runBatch((db) => {
    let changed = false;
    // Later jobs see what earlier jobs of this run produced.
    const all = [...db.items];
    const created: Mutation[] = [];
    const updated = jobs(db.prefs).map((j) => {
      if (!due(j, all, now)) return j;
      changed = true;
      if (missingScope(j, all)) return { ...j, manual: false, paused: true };
      const items = all.filter(
        (i) => !i.trash && (!j.matter || i.matter === j.matter),
      );
      const docs = j.seen
        ? incoming(j, items)
        : items.filter(
            (i) =>
              i.kind === "doc" &&
              (j.ids.length ? j.ids.includes(i.id) : i.type !== "agent-report"),
          );
      const text = report(
        j.goal,
        docs,
        items.filter((i) => i.kind === "task" && (!!j.matter || !j.ids.length)),
        notes(db.prefs, j.matter),
      );
      const result = j.reminder
        ? row("task", j.goal, {
            matter: j.matter,
            type: "agent-reminder",
            tag: "Tarea",
            status: "Pendiente",
            owner: db.prefs.name,
            date: j.manual
              ? day(0, now) + "T" + now.toTimeString().slice(0, 5)
              : j.next,
          })
        : row("doc", "Informe · " + j.goal.slice(0, 48), {
            text,
            matter: j.matter,
            type: "agent-report",
          });
      all.unshift(result);
      created.push({ op: "put", entity: result });
      return {
        ...(j.manual && (j.paused || new Date(j.next) > now)
          ? j
          : advance(j, now)),
        seen: j.seen ? [...j.seen, ...docs.map((d) => d.id)] : undefined,
        manual: false,
        runs: [
          { id: result.id, at: now.toLocaleString("es-MX") },
          ...(j.runs || []),
        ].slice(0, 20),
        result: result.id,
        ran: now.toLocaleString("es-MX"),
      };
    });
    return changed
      ? [
          ...created,
          { op: "prefs", values: { agentJobs: JSON.stringify(updated) } },
        ]
      : [];
  });
}

function Integrations({ insert }: { insert: (v: string) => void }) {
  const [tools, list] = useState<Remote[]>([]),
    [tool, pick] = useState(""),
    [status, say] = useState(""),
    [busy, wait] = useState(false);
  const [review, prepare] = useState<Record<string, unknown>>();
  const selected = tools.find((item) => item.name === tool);
  const schema = selected?.inputSchema;
  const fields = Object.entries(schema?.properties ?? {});
  const supported =
    schema?.type === "object" &&
    fields.every(
      ([, field]) =>
        field &&
        ["string", "integer", "number", "boolean"].includes(field.type) &&
        (!field.enum ||
          (Array.isArray(field.enum) &&
            field.enum.every((value) => typeof value === "string"))),
    );
  async function run(args?: Record<string, unknown>) {
    if (busy) return;
    wait(true);
    say("");
    try {
      const data = await mcp(args ? tool : undefined, args);
      if (args) {
        if (data.isError) throw Error();
        const text = Array.isArray(data.content)
          ? data.content
              .filter((item: { type: string }) => item?.type === "text")
              .map((item: { text: string }) => item.text)
              .join("\n")
          : "";
        if (!text && !data.structuredContent) throw Error();
        insert(
          (text || JSON.stringify(data.structuredContent)).slice(0, 20000),
        );
      } else {
        if (!Array.isArray(data.tools)) throw Error();
        pick("");
        list(data.tools);
        say(
          data.tools.length === 1
            ? "1 herramienta disponible"
            : data.tools.length + " herramientas disponibles",
        );
      }
    } catch {
      say(
        args
          ? "No se pudo confirmar el resultado. Comprueba la operación antes de repetirla."
          : "No se pudieron consultar las integraciones.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <small>
        Revisa los datos antes de autorizar la operación. La herramienta puede
        modificar datos.
      </small>
      <Btn
        className="outline"
        disabled={busy}
        onClick={() => {
          prepare(undefined);
          void run();
        }}
      >
        Descubrir herramientas
      </Btn>
      {tools.map((t) => (
        <Btn
          key={t.name}
          className="start"
          disabled={busy}
          aria-pressed={tool === t.name}
          onClick={() => {
            prepare(undefined);
            pick(t.name);
            say("");
          }}
        >
          {t.name}
        </Btn>
      ))}
      {selected &&
        (supported ? (
          <form
            key={tool}
            onChange={() => prepare(undefined)}
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              const values = new FormData(event.currentTarget);
              const args = Object.fromEntries(
                fields.flatMap(([name, field], index) => {
                  const value = values.get("input-" + index);
                  if (value === "" || value === null) return [];
                  return [
                    [
                      name,
                      field.type === "boolean"
                        ? value === "true"
                        : field.type === "string"
                          ? value
                          : Number(value),
                    ],
                  ];
                }),
              );
              if (!busy) prepare(args);
            }}
          >
            <b>{tool}</b>
            <p>{selected.description}</p>
            {fields.map(([name, field], index) => {
              const props = {
                name: "input-" + index,
                disabled: busy,
                required: schema?.required?.includes(name),
              };
              return (
                <label key={name}>
                  {field.title || name}
                  {field.enum || field.type === "boolean" ? (
                    <select {...props}>
                      <option value="">Selecciona una opción</option>
                      {field.type === "boolean" ? (
                        <>
                          <option value="true">Sí</option>
                          <option value="false">No</option>
                        </>
                      ) : (
                        field.enum?.map((value) => (
                          <option key={value}>{value}</option>
                        ))
                      )}
                    </select>
                  ) : (
                    <input
                      {...props}
                      type={field.type === "string" ? "text" : "number"}
                      step={field.type === "integer" ? 1 : "any"}
                    />
                  )}
                  {field.description && <small>{field.description}</small>}
                </label>
              );
            })}
            {!review ? (
              <button type="submit" disabled={busy} className="primary">
                Revisar operación
              </button>
            ) : (
              <section
                className="operationReview stack"
                aria-label="Solicitud de autorización"
              >
                <strong>Autorizar una ejecución de {tool}</strong>
                {Object.keys(review).length ? (
                  <dl>
                    {Object.entries(review).map(([key, value]) => (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <small>Sin argumentos</small>
                )}
                <small>
                  Se enviarán estos argumentos a la herramienta. El resultado se
                  añadirá a tu consulta sin enviarla.
                </small>
                <div className="flex">
                  <Btn disabled={busy} onClick={() => prepare(undefined)}>
                    Cancelar solicitud
                  </Btn>
                  <Btn
                    className="primary"
                    disabled={busy}
                    onClick={() => {
                      prepare(undefined);
                      void run(review);
                    }}
                  >
                    Autorizar y adjuntar resultado
                  </Btn>
                </div>
              </section>
            )}
          </form>
        ) : (
          <p>
            Esta herramienta necesita un formulario que aún no está disponible.
          </p>
        ))}
      <span role="status">{busy ? "Conectando…" : status}</span>
    </div>
  );
}
export function Controls({
  busy,
  matter,
  ids,
  goal,
  insert,
  skill,
  attach,
}: {
  matter: string;
  ids: string[];
  goal: string;
  insert: (v: string) => void;
  skill: (d: Item) => void;
  busy?: boolean;
  attach: (ids: string[]) => void;
}) {
  const managed = useAgentService();
  const { p, list, get } = useApp();
  const [tab, set] = useState(""),
    [scope, change] = useState(matter),
    [error, say] = useState("");
  const plan = jobs(p);
  const memories = notes(p, scope);
  function useText(v: string) {
    insert(v);
    set("");
  }
  const [status, filter] = useState("");
  const scoped = plan.filter((j) => !matter || j.matter === matter);
  const pending = scoped.filter((j) => !j.paused).length;
  const visible = scoped.filter(
    (j) =>
      !status ||
      (status === "reports"
        ? !j.reminder &&
          j.result &&
          get(j.result)?.kind === "doc" &&
          !get(j.result)?.trash
        : jobStatus(j) === status),
  );
  return (
    <>
      <Btn
        label="Programaciones"
        disabled={busy}
        onClick={() => {
          change(matter);
          filter("");
          set("Programaciones");
        }}
      >
        <Clock3 />
        {pending || ""}
      </Btn>
      <Btn
        label="Configurar agente"
        disabled={busy}
        onClick={() => {
          change(matter);
          set("Memoria");
        }}
      >
        <Settings2 />
      </Btn>
      {tab && (
        <Modal title="Agente" exit={() => set("")}>
          <div className="flex">
            {[
              "Memoria",
              "Programaciones",
              "Skills",
              "Conectores",
              ...(managed ? ["Integraciones"] : []),
            ].map((t) => (
              <Btn
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => {
                  set(t);
                  say("");
                }}
              >
                {t}
              </Btn>
            ))}
          </div>
          {tab === "Memoria" && (
            <Picker
              kind="case"
              empty="Despacho"
              value={scope}
              onChange={change}
            />
          )}
          {tab === "Memoria" && (
            <>
              <small>
                Notas disponibles solo en este ámbito. También puedes escribir
                «Recuerda que…».
              </small>
              <form
                key={scope}
                className="flex"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = String(
                    new FormData(e.currentTarget).get("note"),
                  ).trim();
                  if (v)
                    prefs({
                      ["notes-" + scope]: JSON.stringify([
                        ...new Set([...memories, v]),
                      ]),
                    });
                  e.currentTarget.reset();
                }}
              >
                <input
                  name="note"
                  required
                  placeholder="Qué debe recordar"
                  aria-label="Nueva memoria"
                />
                <button className="primary">Recordar</button>
              </form>
              {memories.map((m) => (
                <div key={m} className="between line">
                  <details className="memoryEntry">
                    <summary>{m}</summary>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const value = String(
                          new FormData(event.currentTarget).get("value"),
                        ).trim();
                        if (value && value !== m)
                          prefs({
                            ["notes-" + scope]: JSON.stringify([
                              ...new Set(
                                memories.map((note) =>
                                  note === m ? value : note,
                                ),
                              ),
                            ]),
                          });
                      }}
                    >
                      <textarea
                        name="value"
                        aria-label="Editar memoria"
                        defaultValue={m}
                        required
                      />
                      <button>Guardar memoria</button>
                    </form>
                  </details>
                  <Btn
                    label="Olvidar"
                    onClick={() =>
                      prefs({
                        ["notes-" + scope]: JSON.stringify(
                          memories.filter((x) => x !== m),
                        ),
                      })
                    }
                  >
                    <X />
                  </Btn>
                </div>
              ))}
            </>
          )}
          {tab === "Programaciones" && (
            <>
              <small>
                Informes de cláusulas y agenda. Se ejecutan con el despacho
                abierto y recuperan una ejecución pendiente al volver.{" "}
                {ids.length
                  ? ids.length + " documentos seleccionados."
                  : "Incluye todo el ámbito elegido."}
              </small>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget),
                    next = String(data.get("next")),
                    goal = String(data.get("goal")).trim();
                  if (!goal) return;
                  persist([
                    {
                      id: crypto.randomUUID(),
                      goal,
                      next,
                      repeat: String(data.get("repeat")),
                      matter,
                      ids,
                    },
                    ...plan,
                  ]);
                  e.currentTarget.reset();
                }}
              >
                <label>
                  Objetivo del informe
                  <input required name="goal" defaultValue={goal} />
                </label>
                <label>
                  Primera ejecución
                  <input required type="datetime-local" name="next" />
                </label>
                <select name="repeat" aria-label="Frecuencia">
                  <option>Una vez</option>
                  <option>Diaria</option>
                  <option>Semanal</option>
                  <option>Laborables</option>
                  <option>Mensual</option>
                </select>
                <button className="primary" disabled={p.role === "Lector"}>
                  Programar
                </button>
              </form>
              <label>
                Encargos · {matter ? get(matter)?.name : "Todo el despacho"}
                <select value={status} onChange={(e) => filter(e.target.value)}>
                  <option value="">Todos ({scoped.length})</option>
                  <option value="Programada">Programadas ({pending})</option>
                  <option value="En pausa">En pausa</option>
                  <option value="Completada">Completadas</option>
                  <option value="reports">Con informe</option>
                </select>
              </label>
              {!visible.length && (
                <small role="status">Sin encargos en esta vista.</small>
              )}
              {visible.map((j) => (
                <JobCard key={j.id} id={j.id} />
              ))}
            </>
          )}
          {tab === "Skills" && (
            <>
              <small>
                Usa instrucciones reutilizables. Puedes editarlas en
                Herramientas.
              </small>
              {list("tool").map((d) => (
                <Btn
                  key={d.id}
                  className="outline"
                  onClick={() => {
                    set("");
                    skill(d);
                  }}
                >
                  {d.name}
                </Btn>
              ))}
              <label>
                Importar skill de texto (.md)
                <input
                  type="file"
                  accept=".md"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (f.size > 64000) return say("Máximo 64 KB");
                    save(
                      row("tool", f.name.replace(/\.md$/i, ""), {
                        text: await f.text(),
                        type: "skill",
                        tag: "Asistente",
                      }),
                      "Skill guardada",
                    );
                  }}
                />
              </label>
            </>
          )}
          {managed && tab === "Integraciones" && (
            <Integrations insert={useText} />
          )}
          {tab === "Conectores" && (
            <>
              <label>
                Importar desde el equipo o una carpeta sincronizada
                <input
                  type="file"
                  multiple
                  onChange={async (e) => {
                    const files = await importFiles(
                      Array.from(e.target.files || []),
                      matter,
                    );
                    if (files.length) {
                      attach(files);
                      set("");
                    } else say("No se pudo importar");
                  }}
                />
              </label>
              <Btn
                className="outline"
                onClick={() => {
                  const tasks = list("task").filter(
                    (t) => !matter || t.matter === matter,
                  );
                  download(
                    "agenda-" + day() + ".ics",
                    [
                      "BEGIN:VCALENDAR",
                      "VERSION:2.0",
                      "PRODID:-//Galeeuz//ES",
                      ...tasks.map((t) =>
                        [
                          "BEGIN:VEVENT",
                          "UID:" + t.id,
                          "DTSTAMP:" +
                            new Date()
                              .toISOString()
                              .replace(/[-:]/g, "")
                              .slice(0, 15) +
                            "Z",
                          "DTSTART:" +
                            t.date?.replace(/[-:]/g, "").slice(0, 13) +
                            "00",
                          "SUMMARY:" + t.name.replace(/[\r\n]/g, " "),
                          "END:VEVENT",
                        ].join("\r\n"),
                      ),
                      "END:VCALENDAR",
                    ].join("\r\n"),
                  );
                }}
              >
                Exportar agenda al calendario (.ics)
              </Btn>
              <small>
                Los servicios en la nube de Preferencias siguen en simulación.
              </small>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </>
  );
}

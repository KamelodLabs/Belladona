import { useEffect, useRef, useState } from "react";
import { Clock3, Settings2, X } from "lucide-react";
import { day, row, type Item } from "./model";
import { prefs, useApp, save, download, visit, runBatch } from "./store";
import { Modal, Btn, Picker } from "./ui";
import { advance, mcp, report, type Job, type Remote } from "./engine";
import { importFiles } from "./files";
export function Orb() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = -100;
    function draw(t: number) {
      if (!media.matches && !canvas.closest(".agentDock"))
        frame = requestAnimationFrame(draw);
      if (t - last < 60 || !ctx) return;
      last = t;
      ctx.clearRect(0, 0, 320, 320);
      for (let i = 0; i < 2600; i++) {
        const y = 1 - (2 * i) / 2600,
          r = Math.sqrt(1 - y * y),
          a = i * 2.399963 + t * 0.00027;
        const z = Math.sin(a) * r,
          x = Math.cos(a) * r;
        const radius =
          116 +
          Math.sin(5 * a + y * 8 + t * 0.001) * 3 +
          (i % 19 === 0 ? 21 * Math.sin(i) : 0);
        const light = (1 - y * 0.59 - x * 0.45 + z * 0.35) / 2;
        ctx.fillStyle =
          "hsla(" +
          (328 + 38 * y) +
          ",52%," +
          (29 + light * 53) +
          "%," +
          (z < 0 ? 0.17 : 0.86) +
          ")";
        ctx.beginPath();
        ctx.arc(
          160 + x * radius,
          160 + y * radius,
          z < 0 ? 1 : 1.8,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    draw(0);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <canvas
      className="orb"
      aria-hidden="true"
      width="320"
      height="320"
      ref={ref}
    />
  );
}
export function jobs(p: Record<string, string>): Job[] {
  return JSON.parse(p.agentJobs || "[]");
}
export function notes(p: Record<string, string>, scope: string): string[] {
  return JSON.parse(p["notes-" + scope] || "[]");
}
export function Scheduler() {
  const { db } = useApp();
  useEffect(() => {
    if (!db.prefs.agentJobs || db.prefs.role === "Lector") return;
    function check() {
      const now = new Date();
      if (!jobs(db.prefs).some((j) => !j.paused && new Date(j.next) <= now))
        return;
      void navigator.locks.request("galeeuz-schedule", () => runDue(now));
    }
    check();
    const timer = setInterval(check, 10000);
    return () => clearInterval(timer);
  }, [db]);
  return null;
}
function runDue(now: Date) {
  runBatch((db) => {
    let changed = false;
    const updated = jobs(db.prefs).map((j) => {
      if (j.paused || new Date(j.next) > now) return j;
      changed = true;
      const items = db.items.filter(
        (i) => !i.trash && (!j.matter || i.matter === j.matter),
      );
      const docs = items.filter(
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
      const result = row("doc", "Informe · " + j.goal.slice(0, 48), {
        text,
        matter: j.matter,
        type: "agent-report",
      });
      db.items.unshift(result);
      return {
        ...advance(j, now),
        result: result.id,
        ran: now.toLocaleString("es-MX"),
      };
    });
    if (changed) db.prefs.agentJobs = JSON.stringify(updated);
    return changed;
  });
}

function Server({ insert }: { insert: (v: string) => void }) {
  const { p } = useApp();
  const [url, set] = useState(p.mcpUrl || "http://127.0.0.1:3001/mcp"),
    [tools, list] = useState<Remote[]>([]),
    [tool, pick] = useState(""),
    [args, edit] = useState("{}"),
    [status, say] = useState(""),
    [busy, wait] = useState(false);
  async function run(call: boolean) {
    wait(true);
    say("");
    try {
      const data = await mcp(
        url,
        call ? tool : undefined,
        call ? JSON.parse(args) : undefined,
      );
      if (call) {
        if (data.isError) throw Error(JSON.stringify(data.content));
        insert(
          JSON.stringify(data.content ?? data.structuredContent).slice(
            0,
            20000,
          ),
        );
      } else {
        prefs({ mcpUrl: url });
        list(data.tools);
        say(data.tools.length + " herramientas disponibles");
      }
    } catch (e) {
      say(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <small>
        Servidor local MCP por HTTP. Solo se envían los argumentos que apruebes.
        La herramienta puede modificar datos.
      </small>
      <label>
        Dirección MCP
        <input
          value={url}
          onChange={(e) => {
            set(e.target.value);
            list([]);
            pick("");
            say("");
          }}
        />
      </label>
      <Btn className="outline" disabled={busy} onClick={() => run(false)}>
        Descubrir herramientas
      </Btn>
      {tools.map((t) => (
        <Btn key={t.name} className="start" onClick={() => pick(t.name)}>
          {t.name}
        </Btn>
      ))}
      {tool && (
        <>
          <b>{tool}</b>
          <p>{tools.find((t) => t.name === tool)?.description}</p>
          <code className="pre">
            {JSON.stringify(tools.find((t) => t.name === tool)?.inputSchema)}
          </code>
          <label>
            Argumentos JSON
            <textarea value={args} onChange={(e) => edit(e.target.value)} />
          </label>
          <Btn disabled={busy} className="primary" onClick={() => run(true)}>
            Autorizar y adjuntar resultado
          </Btn>
        </>
      )}
      <span role="status">{busy ? "Conectando…" : status}</span>
    </div>
  );
}
export function Controls({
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
  attach: (ids: string[]) => void;
}) {
  const { p, list, get } = useApp();
  const [tab, set] = useState(""),
    [scope, change] = useState(matter),
    [error, say] = useState("");
  const plan = jobs(p);
  const memories = notes(p, scope);
  function persist(v: Job[]) {
    prefs({ agentJobs: JSON.stringify(v) });
  }
  function useText(v: string) {
    insert(v);
    set("");
  }
  const pending = plan.filter((j) => !j.paused).length;
  return (
    <>
      <Btn
        label="Programaciones"
        onClick={() => {
          change(matter);
          set("Programaciones");
        }}
      >
        <Clock3 />
        {pending || ""}
      </Btn>
      <Btn
        label="Configurar agente"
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
              "MCP",
              "Modelo",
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
          {["Memoria", "Programaciones"].includes(tab) && (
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
                  {m}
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
                Informes locales de cláusulas y agenda. Se ejecutan con el
                despacho abierto y recuperan una ejecución pendiente al volver.{" "}
                {scope === matter && ids.length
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
                      matter: scope,
                      ids: scope === matter ? ids : [],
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
                </select>
                <button className="primary" disabled={p.role === "Lector"}>
                  Programar
                </button>
              </form>
              {plan.map((j) => (
                <article key={j.id} className="stack">
                  <b>{j.goal}</b>
                  <small>
                    {get(j.matter)?.name || "Despacho"} · {j.repeat} ·{" "}
                    {j.paused ? "Inactiva" : j.next.replace("T", " ")}
                  </small>
                  {j.result && get(j.result) && (
                    <Btn
                      className="outline"
                      onClick={() => visit(get(j.result)!)}
                    >
                      Ver informe · {j.ran}
                    </Btn>
                  )}
                  <div className="flex">
                    <Btn
                      onClick={() =>
                        persist(
                          plan.map((x) =>
                            x.id === j.id ? { ...x, paused: !j.paused } : x,
                          ),
                        )
                      }
                    >
                      {j.paused ? "Reactivar" : "Pausar"}
                    </Btn>
                    <Btn
                      onClick={() => persist(plan.filter((x) => x.id !== j.id))}
                    >
                      Eliminar
                    </Btn>
                  </div>
                </article>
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
                        tag: "Asistente",
                      }),
                      "Skill guardada",
                    );
                  }}
                />
              </label>
            </>
          )}
          {tab === "MCP" && <Server insert={useText} />}
          {tab === "Modelo" && (
            <>
              <small>
                El motor local extrae citas y prepara informes sin red. Ollama
                requiere un modelo con herramientas en 127.0.0.1:11434 y CORS.
                Puede recibir el historial, las notas y los datos del ámbito
                seleccionado.
              </small>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  prefs({
                    ollama: String(
                      new FormData(e.currentTarget).get("model"),
                    ).trim(),
                  });
                  set("");
                }}
              >
                <label>
                  Modelo Ollama
                  <input
                    name="model"
                    defaultValue={p.ollama}
                    placeholder="Vacío para usar extracción local"
                  />
                </label>
                <button className="primary">Guardar modelo</button>
              </form>
            </>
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

import { useApp, visit } from "./store";
import { A, Btn, Find, Header } from "./ui";
import { jobs, JobCard } from "./actions";
import { dateLabel, day, fold } from "./model";
import { useView } from "./view";
import {
  ArrowUpRight,
  CalendarDays,
  FileText,
  BriefcaseBusiness,
} from "lucide-react";

export function Workday() {
  const { list, p, get } = useApp();
  const [query, search] = useView<string>("lookup", "");
  const [scope, select] = useView<string>("scope", "");
  const [mode, set] = useView<string>("workMode", "Pendientes");
  const cases = list("case");
  const matches = cases.filter((m) => {
    const client = get(m.client);
    return fold(
      [
        m.name,
        m.folio,
        m.owner,
        m.place,
        client?.name,
        client?.phone,
        client?.email,
      ].join(" "),
    ).includes(fold(query.trim()));
  });
  const byTime = list("task")
    .filter((t) => t.status !== "Hecha")
    .sort(
      (a, b) =>
        (a.instant ?? Date.parse(a.date!)) - (b.instant ?? Date.parse(b.date!)),
    );
  const lost = scope && !cases.some((m) => m.id === scope);
  const chosen = lost
    ? undefined
    : (matches.find((m) => m.id === scope) ??
      matches.find((m) => m.id === byTime[0]?.matter) ??
      matches[0]);
  const tasks = byTime.filter((t) => t.matter === chosen?.id);
  const docs = list("doc")
    .filter((d) => d.matter === chosen?.id)
    .sort((a, b) => b.at - a.at);
  const plan = jobs(p).filter((j) => j.matter === chosen?.id);
  const deliveries = list("delivery").filter(
    (x) => x.matter === chosen?.id && x.status === "Por revisar",
  );
  const chats = list("chat").filter((x) => x.matter === chosen?.id);
  const base = "/cases/" + chosen?.id;
  return (
    <>
      <Header title="Mi jornada">
        <A className="outline" to="/calendar">
          <CalendarDays />
          Agenda
        </A>
      </Header>
      <section className="dayRoom">
        <div className="dayIntro">
          <small>
            {p.firm} · {p.role} · {dateLabel(day())}
          </small>
          <h2>Trabajo del despacho</h2>
        </div>
        <div className="dayGrid">
          <div className="matterList">
            <Find
              hint="Buscar asunto, folio o contacto"
              value={query}
              set={(value) => {
                search(value);
                select("");
              }}
            />
            <span role="status">
              {lost &&
                "El expediente seleccionado ya no está disponible. Elige otro para continuar."}
            </span>
            <small>{matches.length} expedientes</small>
            {matches.map((m) => (
              <Btn
                key={m.id}
                aria-pressed={chosen === m}
                onClick={() => select(m.id)}
              >
                <BriefcaseBusiness />
                <span>
                  <small>
                    {m.folio} · {get(m.client)?.name || "Sin cliente"}
                  </small>
                  <b>{m.name}</b>
                  <small>{m.owner}</small>
                </span>
              </Btn>
            ))}
            {!matches.length && (
              <p>
                {cases.length
                  ? "Sin coincidencias. Prueba con el correo o el folio."
                  : "Crea tu primer expediente para organizar la jornada."}
              </p>
            )}
            {!matches.length && <A to="/cases">Ir a expedientes</A>}
          </div>
          {chosen && (
            <div className="dayFocus" key={chosen.id}>
              <div className="matterHeading">
                <small>
                  {chosen.folio} · {chosen.status}
                </small>
                <A to={base}>
                  {chosen.name} <ArrowUpRight />
                </A>
                <span>
                  {get(chosen.client)?.name} · {chosen.owner}
                </span>
              </div>
              <nav className="tabs">
                {["Pendientes", "Documentos", "Consultas", "Ejecuciones"].map(
                  (x) => (
                    <Btn
                      key={x}
                      aria-pressed={mode === x}
                      className={mode === x ? "active" : ""}
                      onClick={() => set(x)}
                    >
                      {x}
                    </Btn>
                  ),
                )}
              </nav>
              {mode === "Pendientes" && (
                <>
                  {deliveries.length > 0 && (
                    <A className="dayRow" to={base + "/shared"}>
                      Revisar entregas del cliente ({deliveries.length})
                    </A>
                  )}
                  {tasks.map((t) => (
                    <Btn key={t.id} className="dayRow" onClick={() => visit(t)}>
                      <span>
                        <small>
                          {t.tag} · {t.owner}
                        </small>
                        <b>{t.name}</b>
                      </span>
                      <span>
                        {dateLabel(t.date)} · {t.date?.slice(11)}
                        <small>{t.zone}</small>
                      </span>
                    </Btn>
                  ))}
                  {!tasks.length && !deliveries.length && (
                    <p>Sin pendientes para este asunto.</p>
                  )}
                  <A className="inlineLink" to={base + "/tasks"}>
                    Abrir agenda del expediente
                  </A>
                </>
              )}
              {mode === "Documentos" && (
                <>
                  {docs.map((d) => (
                    <A className="dayRow" key={d.id} to={"/studio/" + d.id}>
                      <FileText />
                      <span>
                        {d.name}
                        <small>
                          {dateLabel(d.at)} ·{" "}
                          {d.notes?.filter((n) => !n.done).length || 0} notas
                          pendientes
                        </small>
                      </span>
                    </A>
                  ))}
                  {!docs.length && <p>Sin documentos.</p>}
                  <A className="inlineLink" to={base + "/docs"}>
                    Gestionar archivos
                  </A>
                </>
              )}
              {mode === "Consultas" && (
                <>
                  {chats.map((c) => (
                    <A className="dayRow" key={c.id} to={"/assistant/" + c.id}>
                      {c.name}
                      <small>{dateLabel(c.at)}</small>
                    </A>
                  ))}
                  {!chats.length && <p>Sin conversaciones previas.</p>}
                  <A className="inlineLink" to={"/assistant/" + chosen.id}>
                    Consultar este asunto
                  </A>
                </>
              )}
              {mode === "Ejecuciones" && (
                <>
                  <p>
                    Las tareas programadas se ejecutan con el despacho abierto.
                  </p>
                  {plan.map((j) => (
                    <div key={j.id}>
                      <JobCard id={j.id} />
                      <details>
                        <summary>
                          Historial de ejecuciones ({j.runs?.length || 0})
                        </summary>
                        {j.runs?.map((run) => (
                          <p key={run.id}>
                            {run.at} ·{" "}
                            {get(run.id)?.name || "Resultado no disponible"}
                          </p>
                        ))}
                      </details>
                    </div>
                  ))}
                  {!plan.length && (
                    <p>Sin ejecuciones programadas en este asunto.</p>
                  )}
                  <A className="inlineLink" to={"/assistant/" + chosen.id}>
                    Abrir agente del asunto
                  </A>
                </>
              )}
              <div className="dayLinks">
                <A to={base + "/shared"}>Portal del cliente</A>
                <A to={base + "/activity"}>Actividad</A>
                <A to={base + "/reviews"}>Revisiones</A>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

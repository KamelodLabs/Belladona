import { Lock, Plus, Table2, ChevronRight } from "lucide-react";
import { useRef } from "react";
import type { Chat, Matter, NextStep, Review } from "../../contracts";
import {
  Activity as MatterActivity,
  AgendaList,
  ArchiveConfirm,
  ArchiveList,
  ClientList,
  MatterHead,
  MatterList,
  nextSteps,
  PhoneSummary,
  Pills,
  shareState,
  ShareContent,
  Summary,
  WorkList,
  type Filters,
  type ListView,
} from "../matters";
import { Banner, Button, usePanelLayer } from "@/shared/ui";
import { useMedia } from "./media";
import { NewMatter } from "./matter-new";
import { MatterDocs } from "./matter-docs";
import { FollowUp, RequestBuilder } from "../requests";
import { ReviewList } from "../table-review/list";
import {
  amend,
  askText,
  go,
  inspect,
  open,
  save,
  saveTogether,
  toast,
  useApp,
  visit,
} from "./store";
import { useView } from "./view";
import { day, fold, row, seesInternal } from "./model";
import { A, Btn, Empty, Find, Header } from "./ui";

const filterKeys = ["area", "place", "stage", "owner"] as const;

function useFilters(): [Filters, (f: Filters) => void] {
  const { query } = useApp();
  // The address wins; without one, the filters are the ones left behind.
  const [kept, keep] = useView<string>("matterFilters", "");
  const named = ["q", ...filterKeys].some((k) => query.has(k));
  const params = named ? query : new URLSearchParams(kept);
  const read = (k: string) => params.get(k)?.split("|").filter(Boolean) ?? [];
  const filters: Filters = {
    q: params.get("q") ?? "",
    area: read("area"),
    place: read("place"),
    stage: read("stage"),
    owner: read("owner"),
  };
  return [
    filters,
    (next) => {
      const params = new URLSearchParams();
      if (next.q) params.set("q", next.q);
      for (const k of filterKeys)
        if (next[k].length) params.set(k, next[k].join("|"));
      const text = String(params);
      keep(text);
      amend("/cases" + (text ? "?" + text : ""));
    },
  ];
}

const onView = (view: ListView) =>
  go(view === "clients" ? "/cases?view=clients" : "/cases");

export function Records() {
  const { db, list, get, p, id, page, current, query } = useApp();
  const [filters, setFilters] = useFilters();
  const [clientQuery, search] = useView<string>("clientQuery", "");
  if (page === "cases" && id && current?.kind === "case")
    return <Detail matter={current} />;
  const today = day();
  const readOnly = p.role === "Lector";
  const all = db.items.filter((d) => d.kind === "case" && !d.trash) as Matter[];
  const clients = list("client");
  const archived = all.filter((m) => m.archived);
  if (query.get("view") === "archived")
    return (
      <>
        <Header title="Expedientes · Archivados" />
        <ArchiveList
          matters={archived}
          clients={clients}
          readOnly={readOnly}
          onRestore={(m) =>
            save({ ...m, archived: undefined }, "Expediente restaurado")
          }
        />
      </>
    );
  const asked = get(query.get("archive") ?? undefined);
  return (
    <>
      <Header title="Expedientes" />
      {page === "clients" ? (
        <ClientList
          key={id}
          matters={list("case")}
          tasks={list("task")}
          clients={clients}
          today={today}
          query={clientQuery}
          onQuery={search}
          expanded={id}
          readOnly={readOnly}
          onView={onView}
          onCreate={() => open("edit", { kind: "client" })}
          onEdit={(c) => open("edit", { id: c.id })}
        />
      ) : (
        <MatterList
          matters={list("case")}
          tasks={list("task")}
          clients={clients}
          today={today}
          filters={filters}
          onFilters={setFilters}
          archived={archived.length}
          readOnly={readOnly}
          onView={onView}
          onOpen={go}
          onCreate={() => go("/cases?new=1")}
          onStage={(m, stage) => void changeStage(m, stage, p.name)}
          onArchived={() => go("/cases?view=archived")}
        />
      )}
      {query.get("new") && !readOnly && (
        <NewMatter close={() => amend("/cases")} />
      )}
      {asked?.kind === "case" && !asked.archived && !readOnly && (
        <ArchiveConfirm
          matter={asked}
          onCancel={() => amend("/cases")}
          onConfirm={() => {
            save(
              { ...asked, archived: { by: p.name, at: Date.now() } },
              "Expediente archivado",
            );
            amend("/cases");
          }}
        />
      )}
    </>
  );
}

/** The stage is a fact of the matter: changing it asks first and is recorded. */
async function changeStage(matter: Matter, stage: string, who: string) {
  const ok = await askText(
    `¿Cambiar la etapa de «${matter.name}» a ${stage}?`,
    "",
    true,
  );
  if (!ok) return;
  saveTogether(
    [
      { item: { ...matter, status: stage }, event: "" },
      {
        item: row("event", "cambió la etapa a " + stage, {
          matter: matter.id,
          parent: matter.id,
          owner: who,
          verb: "cambió la etapa a",
          object: stage,
          text: matter.status ? "Antes: " + matter.status : undefined,
        }),
        event: "",
      },
    ],
    true,
  );
  toast("Etapa actualizada");
}

function SharePopover({
  onClose,
  children,
}: {
  onClose: () => void;
  children: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  usePanelLayer(heading, onClose);
  return (
    <>
      <div className="mx-away" onClick={onClose} />
      <div className="mx-popover" role="dialog" aria-labelledby="mx-share">
        <h2 id="mx-share" ref={heading} tabIndex={-1}>
          Compartir con el cliente
        </h2>
        {children}
      </div>
    </>
  );
}

const agendaKinds = {
  all: () => true,
  legal: (tag = "") => tag === "Plazo procesal" || tag === "Término",
  task: (tag = "") => tag === "Tarea" || !tag,
  hearing: (tag = "") => tag === "Audiencia",
};

function Detail({ matter }: { matter: Matter }) {
  const { tab = "summary", sub, get, list, p, query } = useApp();
  const phone = useMedia("(max-width: 768px)");
  const [work, pickWork] = useView<string>("work", "all");
  const [agenda, pickAgenda] = useView<string>("agenda", "all");
  const [topic, pickTopic] = useView<string>("topic", "all");
  const today = day();
  const base = "/cases/" + matter.id;
  const share = query.get("share");
  const reader =
    p.role === "Lector" || matter.readers?.includes(p.name)
      ? p.name
      : undefined;
  const readOnly = !!reader || !!matter.archived;
  const own = <T extends { matter?: string }>(items: T[]) =>
    items.filter((x) => x.matter === matter.id);
  const docs = own(list("doc"));
  const tasks = own(list("task"));
  const shares = own(list("share"));
  const items: (Chat | Review)[] = [
    ...own(list("chat")),
    ...own(list("review")),
  ];
  // An archived matter is out of every list, but its own page still shows it.
  const events = list("event").filter((e) => e.matter === matter.id);
  const client = get(matter.client);
  const request = shares.find((s) => shareState(s, today) === "open");
  const steps = nextSteps(matter, tasks);
  const openWork = (w: Chat | Review) =>
    go((w.kind === "chat" ? "/assistant/" : "/reviews/") + w.id);
  function step(s: NextStep) {
    const target = get(s.target);
    if (s.kind === "request") return go(base + "/summary?share=1");
    if (target?.kind === "doc") return inspect("doc", target.id);
    if (target?.kind === "task") return open("edit", { id: target.id });
    if (target?.kind === "review") return go("/reviews/" + target.id);
    go(base + (s.kind === "review" ? "/work" : "/agenda"));
  }
  // The request screens have their own header and no matter tabs.
  if (tab === "requests") {
    const sent = shares.find((s) => s.id === sub);
    return sent ? (
      <FollowUp key={sent.id} matter={matter} share={sent} />
    ) : (
      <RequestBuilder key={matter.id} matter={matter} />
    );
  }
  return (
    <>
      <Header title={matter.name} back={["/cases", "Expedientes"]} plain />
      {reader && !phone && (
        <Banner
          icon={Lock}
          action={{
            label: "Pedir acceso a " + (matter.owner ?? "un administrador"),
            run: () => toast("Pide el acceso al responsable del expediente."),
          }}
        >
          Tienes acceso de Lector: puedes leer y preguntar, no editar ni
          compartir.
        </Banner>
      )}
      <div className="mx-matter">
        <MatterHead
          matter={matter}
          client={client?.kind === "client" ? client : undefined}
          requests={
            shares.filter((s) => shareState(s, today) === "open").length
          }
          tab={tab}
          readOnly={readOnly}
          phone={phone}
          onStage={(stage) => void changeStage(matter, stage, p.name)}
          onShare={() => go(`${base}/${tab}?share=1`)}
          onAsk={() => go("/assistant/" + matter.id)}
          onEdit={() => open("edit", { id: matter.id })}
          onArchive={() => go("/cases?archive=" + matter.id)}
        />
        <div className="mx-body" data-tab={tab}>
          {tab === "summary" && phone ? (
            <PhoneSummary
              steps={steps}
              request={request}
              docs={docs}
              today={today}
              onStep={step}
              onDoc={(d) => inspect("doc", d.id)}
            />
          ) : tab === "summary" ? (
            <Summary
              matter={matter}
              client={client?.kind === "client" ? client : undefined}
              steps={steps}
              work={items}
              today={today}
              readOnly={readOnly}
              reader={reader}
              onStep={step}
              onWork={openWork}
              onAllWork={() => go(base + "/work")}
              onSource={() => go(base + "/docs")}
              onEditFacts={() => open("edit", { id: matter.id })}
            />
          ) : tab === "docs" ? (
            <MatterDocs matter={matter} folder={sub} readOnly={readOnly} />
          ) : tab === "work" ? (
            <>
              <div className="mx-tools">
                <Pills
                  label="Tipo de trabajo"
                  value={work}
                  onChange={pickWork}
                  options={[
                    ["all", "Todo", items.length],
                    ["chat", "Conversaciones", own(list("chat")).length],
                    ["review", "Revisiones", own(list("review")).length],
                  ]}
                />
                <span className="mx-gap" />
                {!readOnly && work !== "review" && (
                  <Button
                    icon={Table2}
                    onClick={() => go("/reviews/new?matter=" + matter.id)}
                  >
                    Nueva revisión en tabla
                  </Button>
                )}
              </div>
              {work === "review" ? (
                <ReviewList
                  reviews={own(list("review"))}
                  today={today}
                  readOnly={readOnly}
                  onOpen={openWork}
                  onNew={() => go("/reviews/new?matter=" + matter.id)}
                  onStart={(book) =>
                    go(
                      `/reviews/new?matter=${matter.id}&` +
                        (book ? "playbook=" + book : "own=1"),
                    )
                  }
                />
              ) : items.length ? (
                <WorkList
                  work={items.filter((w) => work === "all" || w.kind === work)}
                  today={today}
                  onOpen={openWork}
                />
              ) : (
                <Empty
                  title="Sin conversaciones ni revisiones"
                  action={
                    <Btn
                      className="primary"
                      onClick={() => go("/assistant/" + matter.id)}
                    >
                      Preguntar al agente
                    </Btn>
                  }
                />
              )}
            </>
          ) : tab === "agenda" ? (
            <>
              <div className="mx-tools">
                <Pills
                  label="Tipo de fecha"
                  value={agenda as keyof typeof agendaKinds}
                  onChange={pickAgenda}
                  options={[
                    ["all", "Todo"],
                    ["legal", "Plazos procesales"],
                    ["task", "Tareas"],
                    ["hearing", "Audiencias"],
                  ]}
                />
                <span className="mx-gap" />
                {!readOnly && (
                  <Button
                    icon={Plus}
                    onClick={() =>
                      open("edit", { kind: "task", matter: matter.id })
                    }
                  >
                    Nuevo plazo o tarea
                  </Button>
                )}
              </div>
              <AgendaList
                tasks={tasks.filter((t) =>
                  agendaKinds[agenda as keyof typeof agendaKinds](t.tag),
                )}
                today={today}
                readOnly={readOnly}
                onOpen={visit}
                onDone={(t) =>
                  save({ ...t, status: "Hecha" }, "Tarea completada")
                }
              />
            </>
          ) : (
            <>
              <div className="mx-tools">
                <Pills
                  label="Tipo de actividad"
                  value={topic}
                  onChange={pickTopic}
                  options={[
                    ["all", "Todo"],
                    ["documents", "Documentos"],
                    ["agent", "Agente"],
                    ["client", "Cliente"],
                    ["deadlines", "Plazos"],
                  ]}
                />
              </div>
              <MatterActivity
                events={events.filter(
                  (e) => topic === "all" || e.topic === topic,
                )}
                today={today}
              />
            </>
          )}
        </div>
        {share === "1" && !readOnly && (
          <SharePopover
            onClose={() => {
              amend(`${base}/${tab}`);
              // Opening it was a navigation, so the button that did is a new one.
              requestAnimationFrame(() =>
                document.querySelector<HTMLElement>(".mx-share")?.focus(),
              );
            }}
          >
            <ShareContent
              matter={matter}
              shares={shares}
              // Outsiders get no count of the firm's own notes.
              docs={
                seesInternal(p)
                  ? docs
                  : docs.map((d) => ({ ...d, notes: undefined }))
              }
              today={today}
              onAccess={() => open("edit", { id: matter.id })}
              onNew={() => go(`${base}/requests/new`)}
            />
          </SharePopover>
        )}
      </div>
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

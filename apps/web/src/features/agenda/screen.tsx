import { Calendar, Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Matter, Task } from "../../contracts";
import {
  Button,
  EmptyState,
  FilterChip,
  IconButton,
  SegmentedControl,
} from "@/shared/ui";
import { uploadDocuments } from "../overview/commands";
import { useMedia } from "../overview/media";
import type { Item } from "../overview/model";
import { instants, localZone, wall } from "../overview/schedule";
import { amend, go, useApp } from "../overview/store";
import { useView } from "../overview/view";
import { write, writeAgenda, type Ctx } from "./actions";
import { held } from "../overview/model";
import { CreateDeadline } from "./create";
import { AgendaRows, PhoneList } from "./list";
import {
  addDays,
  applyRecalc,
  liveRecalc,
  passageHref,
  canWrite,
  dayMonth,
  groups,
  types,
  weekDays,
  when,
} from "./model";
import { DeadlinePanel } from "./panel";
import { ProposalList } from "./proposals";
import { RecalcDialog } from "./recalc";
import { Side } from "./side";
import { isForumRules, isProposals, isRecalculation } from "./stored";
import { Week } from "./week";

type Filters = Record<
  "matter" | "type" | "area" | "place" | "owner",
  string[]
> & { others: boolean; unconfirmed: boolean };
const none: Filters = {
  matter: [],
  type: [],
  area: [],
  place: [],
  owner: [],
  others: false,
  unconfirmed: false,
};

const jurisdiction = (place: string) =>
  place
    .replace(/^UE /, "Unión Europea ")
    .replace("· CDMX", "· Ciudad de México");

function useNow() {
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Who accepted a proposal, and when. */
const accepted = (by: string) => ({ by, at: Date.now() });

export function AgendaScreen() {
  const { p, query, get, list, db } = useApp();
  const agenda = held(db.items, "agenda") ?? {};
  const phone = useMedia("(max-width: 768px)");
  const zone = p.zone || localZone();
  const [today, clock] = wall(useNow(), zone).split("T") as [string, string];
  const [stored, save] = useView<string>("agendaFilters", JSON.stringify(none));
  const filters: Filters = { ...none, ...JSON.parse(stored) };
  const filter = (change: Partial<Filters>) =>
    save(JSON.stringify({ ...filters, ...change }));
  const [offset, move] = useView<number>("week", 0);
  const view = query.get("view") === "week" && !phone ? "week" : "list";
  const ctx: Ctx = { p, get };
  const me = p.name ?? "";

  // `useApp` already dropped what an outsider may not see (`visible`).
  const tasks = list("task") as Task[];
  const matters = list("case") as Matter[];
  const matterOf = (t: Task) => matters.find((m) => m.id === t.matter);
  const mine = (t: Task) => {
    const m = matterOf(t);
    return (
      // All an external is given is theirs; their matters carry no team.
      p.external === "Sí" ||
      t.owner === me ||
      !!(m && [m.owner, ...(m.team ?? []), ...(m.readers ?? [])].includes(me))
    );
  };
  const matterName = (t: Task) => matterOf(t)?.name;
  const chip = (t: Task) => t.deadline?.display?.matter ?? matterName(t);
  const values = {
    matter: matterName,
    type: (t: Task) => t.tag ?? "Tarea",
    area: (t: Task) => matterOf(t)?.tag,
    place: (t: Task) => t.deadline?.place && jurisdiction(t.deadline.place),
    owner: (t: Task) => t.owner,
  };
  const shown = tasks.filter(
    (t) =>
      (filters.others || mine(t)) &&
      (!filters.unconfirmed || t.confirmed === false) &&
      (Object.keys(values) as (keyof typeof values)[]).every(
        (k) => !filters[k].length || filters[k].includes(values[k](t) ?? ""),
      ),
  );
  const dated = tasks.filter((t) => mine(t) && t.status !== "Hecha");
  const members = [
    ...new Set([me, ...list("member").map((m) => m.name)].filter(Boolean)),
  ];

  const selected = tasks.find((t) => t.id === query.get("deadline"));
  const writable = canWrite(p);
  const proposals = (agenda.proposals ?? []).filter(isProposals);
  const recalcs = (agenda.recalculations ?? []).filter(isRecalculation);
  const set = proposals.find((x) => x.docId === query.get("proposals"));
  const seen =
    !!set && matters.some((m) => m.id === set.matter) && p.external !== "Sí";
  const change = recalcs.find((x) => x.id === query.get("recalc"));

  const base = "/calendar" + (view === "week" ? "?view=week" : "");
  const at = (more: string) => base + (view === "week" ? "&" : "?") + more;
  const openTask = (t: Task) => go(at("deadline=" + encodeURIComponent(t.id)));
  const close = () => amend(base);

  // The phone list starts at today; what is overdue is above it.
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!phone) return;
    const start = root.current?.querySelector<HTMLElement>("[data-today]");
    const main = root.current?.closest("main");
    if (start && main) main.scrollTop = start.offsetTop - 60;
  }, [phone]);

  function options(k: keyof typeof values) {
    const counts = new Map<string, number>();
    for (const t of tasks.filter((t) => t.status !== "Hecha" && t.date)) {
      const v = values[k](t);
      if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]);
  }
  const chips = (
    [
      ["matter", "Expediente", true],
      ["type", "Tipo", true],
      ["area", "Área", false],
      ["place", "Jurisdicción", false],
      ["owner", "Responsable", true],
    ] as const
  ).map(([key, label, always]) => {
    const found =
      key === "type"
        ? types.map(
            (t) => [t, options(key).find((x) => x[0] === t)?.[1] ?? 0] as const,
          )
        : options(key);
    if (!always && !found.length) return null;
    return (
      <FilterChip
        key={key}
        label={label}
        options={found.map((x) => x[0])}
        counts={key === "place" ? found.map((x) => x[1]) : undefined}
        upWhenOpen
        selected={filters[key]}
        set={(v) => filter({ [key]: v })}
      />
    );
  });
  const toolbar = (
    <>
      <button
        type="button"
        className="ui-chip ag-mine"
        aria-pressed={!filters.others}
        data-active={!filters.others || undefined}
        onClick={() => filter({ others: !filters.others })}
      >
        Mis asuntos
        {!filters.others && <Check aria-hidden="true" />}
      </button>
      {chips}
    </>
  );
  const newButton = (
    <Button
      variant="primary"
      icon={Plus}
      disabled={!writable}
      onClick={() => go(at("new=1"))}
    >
      Nuevo
    </Button>
  );

  const days = weekDays(addDays(today, offset * 7));
  const range =
    (days[0]!.slice(5, 7) === days[6]!.slice(5, 7)
      ? Number(days[0]!.slice(8))
      : dayMonth(days[0])) +
    " – " +
    dayMonth(days[6]) +
    " " +
    days[6]!.slice(0, 4);

  const overlays = (
    <>
      {selected && (
        <DeadlinePanel
          key={selected.id}
          task={selected}
          matter={matterOf(selected)}
          docs={list("doc") as Item[]}
          members={members}
          ctx={ctx}
          me={me}
          zone={zone}
          today={today}
          onClose={close}
        />
      )}
      {query.get("new") && writable && (
        <CreateDeadline
          matters={matters}
          members={members}
          forums={(agenda.forumRules ?? []).filter(isForumRules)}
          ctx={ctx}
          me={me}
          today={today}
          zone={zone}
          matter={query.get("matter") ?? undefined}
          // Asked from a matter, it closes back onto that matter.
          onClose={() => {
            const from = query.get("matter");
            if (from && matters.some((m) => m.id === from))
              amend("/cases/" + encodeURIComponent(from) + "/agenda");
            else close();
          }}
        />
      )}
      {change && p.external !== "Sí" && (
        <RecalcDialog
          change={{ ...change, items: liveRecalc(tasks, change.items) }}
          allowed={writable}
          onClose={close}
          apply={() => {
            const next = applyRecalc(tasks, change.items);
            if (next.length && !write(ctx, next, "Plazos recalculados")) return;
            writeAgenda(p, {
              recalculations: recalcs.filter((x) => x.id !== change.id),
            });
            close();
          }}
        />
      )}
    </>
  );

  if (set && seen) {
    const keep = (ids: string[]) =>
      writeAgenda(p, {
        proposals: proposals.map((x) =>
          x === set
            ? { ...x, items: x.items.filter((i) => !ids.includes(i.id)) }
            : x,
        ),
      });
    const matter = matters.find((m) => m.id === set.matter);
    return (
      <div className="ag">
        <ProposalList
          set={set}
          matter={matter?.name}
          allowed={canWrite(p, matter)}
          onBack={close}
          onPage={(page, quote) => go(passageHref(set.docId, page, quote))}
          discard={(id) => keep([id])}
          accept={(ids) => {
            const stamp = accepted(me);
            const tasks: Task[] = set.items
              .filter((i) => ids.includes(i.id))
              .map((i) => ({
                id: set.docId + "-" + i.id,
                kind: "task",
                name: i.title,
                at: Date.now(),
                matter: set.matter,
                date: i.time ? i.day + "T" + i.time : i.day,
                zone,
                ...(i.time && {
                  instant: instants(i.day + "T" + i.time, zone)[0],
                }),
                tag: i.type,
                owner: matter?.owner ?? me,
                status: "Pendiente",
                confirmed: true,
                ids: [set.docId],
                deadline: {
                  source: "calculated",
                  label: "desde " + set.document,
                  ...(matter?.place && { place: matter.place }),
                  proposed: { by: "Agente", at: Date.now() },
                  confirmedBy: stamp,
                  reminders: [3, 1],
                },
              }));
            if (write(ctx, tasks, "Plazos creados")) keep(ids);
          }}
        />
      </div>
    );
  }

  if (phone)
    return (
      <div className="ag" ref={root}>
        {tasks.length ? (
          <PhoneList
            tasks={shown}
            today={today}
            zone={zone}
            context={(t) => t.deadline?.display?.context ?? chip(t)}
            onOpen={openTask}
          />
        ) : (
          <Empty writable={writable} />
        )}
        {overlays}
      </div>
    );

  const marks = new Map<string, boolean>();
  for (const t of dated) {
    const day = when(t, zone).day;
    if (day) marks.set(day, day < today);
  }
  const found = groups(shown, today, zone);
  return (
    <div
      className="ag"
      ref={root}
      data-view={view}
      data-panel={!!selected || undefined}
    >
      <div className="ag-bar">
        <SegmentedControl
          label="Vista"
          value={view}
          options={[
            ["list", "Lista"],
            ["week", "Semana"],
          ]}
          onChange={(v) => go("/calendar" + (v === "week" ? "?view=week" : ""))}
        />
        {view === "week" ? (
          <>
            <h2>{range}</h2>
            <IconButton
              label="Semana anterior"
              icon={ChevronLeft}
              onClick={() => move(offset - 1)}
            />
            <Button onClick={() => move(0)}>Hoy</Button>
            <IconButton
              label="Semana siguiente"
              icon={ChevronRight}
              onClick={() => move(offset + 1)}
            />
          </>
        ) : (
          toolbar
        )}
        <span className="ag-gap" />
        {newButton}
      </div>
      {view === "week" ? (
        <>
          <div className="ag-bar ag-filters">{toolbar}</div>
          <Week
            days={days}
            tasks={shown}
            loose={shown.filter(
              (t) =>
                !t.date &&
                t.status !== "Hecha" &&
                (t.tag ?? "Tarea") === "Tarea",
            )}
            today={today}
            now={clock}
            zone={zone}
            matter={chip}
            enabled={writable}
            onOpen={openTask}
            onPlace={(t, day, time) =>
              write(
                ctx,
                [
                  {
                    ...t,
                    date: day + "T" + time,
                    zone,
                    instant: instants(day + "T" + time, zone)[0],
                  },
                ],
                "Hora reservada",
              )
            }
          />
        </>
      ) : !tasks.length ? (
        <Empty writable={writable} />
      ) : (
        <div className="ag-body">
          {found.length ? (
            <AgendaRows
              groups={found}
              zone={zone}
              selected={selected?.id}
              matter={chip}
              onOpen={openTask}
            />
          ) : (
            <EmptyState
              variant="no-results"
              icon={Calendar}
              title="Ninguna fecha con estos filtros"
              action={
                <Button onClick={() => save(JSON.stringify(none))}>
                  Quitar filtros
                </Button>
              }
            />
          )}
          <Side
            today={today}
            zone={zone}
            marks={marks}
            unconfirmed={dated.filter((t) => t.confirmed === false).length}
            only={filters.unconfirmed}
            onOnly={() => filter({ unconfirmed: !filters.unconfirmed })}
            onDay={(day) =>
              root.current
                ?.querySelector<HTMLElement>(`[data-day="${day}"]`)
                ?.focus()
            }
          />
        </div>
      )}
      {overlays}
    </div>
  );
}

function Empty({ writable }: { writable: boolean }) {
  return (
    <EmptyState
      variant="first-run"
      icon={Calendar}
      title="Aún no hay fechas en la agenda"
      action={
        <Button disabled={!writable} onClick={uploadDocuments}>
          Subir un acuerdo
        </Button>
      }
    >
      Crea una con «Nuevo» o sube un acuerdo: el Agente propone las fechas y tú
      decides cuáles entran.
    </EmptyState>
  );
}

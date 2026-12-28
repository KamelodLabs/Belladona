import { jobChanges, jobs, notes } from "./agent-records";
import { memberOf } from "./member";
import { useEffect } from "react";

import { Mutation } from "../../contracts";
import { apiBase } from "./config";
import { day, row, type Item, mayWrite } from "./model";
import { useApp, runBatch } from "./store";

import { missingScope, advance, report, type Job } from "./engine";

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
    const member = memberOf(db);
    // With a backend the server runs the schedules.
    if (apiBase || !jobs(db.items, member).length || !mayWrite(db.prefs))
      return;
    function check() {
      const now = new Date();
      if (!jobs(db.items, member).some((j) => due(j, db.items, now))) return;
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
    // Only this member's work, with only this member's notes.
    const member = memberOf(db);
    const updated = jobs(db.items, member).map((j) => {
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
        notes(db.items, member, j.matter),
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
          ...jobChanges(db.items, member, updated).put.map(
            (entity): Mutation => ({
              op: "put",
              entity: { ...entity, at: now.getTime() },
              expectedAt: db.items.find((d) => d.id === entity.id)?.at,
            }),
          ),
        ]
      : [];
  });
}

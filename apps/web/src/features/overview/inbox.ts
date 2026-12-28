import type { InboxItem, InboxType } from "../../contracts";
import { pausedRuns, pendingCard } from "../agent/model";
/** What waits for this person: only things that need an action. */
import { active } from "../matters";
import { memberOf } from "./member";
import { day, held, type DB } from "./model";
import { firmOf, sessionOf } from "../firm/data";
import { usageInbox } from "../usage/inbox";

export type { InboxItem, InboxType };

type Id = { id?: string };

const templates: Record<InboxType, string> = {
  confirmation: "El agente espera tu confirmación para {accion}",
  approval: "{persona} pide aprobar {que}",
  review_finished: "Revisión terminada: {n} celdas por revisar",
  client_response: "{cliente} respondió la solicitud",
  read_failed: "Falló la lectura de {documento}",
  deadline_soon: "{plazo} {vence}",
  deadline_recalculated: "{plazo} pasa del {anterior} al {nueva}",
  usage_notice: "Uso del despacho al 75 %: queda el 25 % del límite semanal",
  usage_warning: "Uso del despacho al 90 %: queda el 10 % del límite semanal",
  limit_reached:
    "Alcanzaron el límite semanal. Se restablece el {dia} a las {hora}.",
  ceiling_reached: "{persona} llegó a su tope y pide más",
  reset_request: "{persona} pide un restablecimiento · USD {precio}",
  runs_ready: "{n} trabajos en pausa listos para reanudar",
  schedule_skipped:
    "Omitido: {trabajo}, alcanzaron el límite semanal. Se ejecuta en su próxima hora programada con uso",
  payment_failed:
    "No se pudo cobrar la suscripción del despacho (solo administradores)",
  report: "El agente dejó un informe: {documento}",
};

/** A notice the server words itself brings `titulo`. */
export const text = (item: Pick<InboxItem, "type" | "values">) =>
  item.values.titulo ??
  (item.type === "runs_ready" && item.values.n === "1"
    ? "1 trabajo en pausa listo para reanudar"
    : templates[item.type].replace(
        /\{(\w+)\}/g,
        (_, key) => item.values[key]!,
      ));

export function when(at: number, now = new Date()) {
  const date = new Date(at);
  const time =
    date.getHours() + ":" + String(date.getMinutes()).padStart(2, "0");
  if (day(0, date) === day(0, now)) return time;
  if (day(0, date) === day(-1, now)) return "ayer " + time;
  return date.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}

function resetLine(at: number, now: Date) {
  const date = new Date(at);
  const long = date
    .toLocaleDateString("es-MX", {
      weekday: "short",
      day: "numeric",
      month: "short",
    })
    .replace(/[.,]| de(?= )/g, "");
  const time =
    date.getHours() + ":" + String(date.getMinutes()).padStart(2, "0");
  const today = day(0, date) === day(0, now) ? "hoy, " : "";
  return `El uso se restableció ${today}${long}, a las ${time}. No se reanudan solos.`;
}

/** Weekdays from today to `date`; holidays need a calendar we do not have. */
function workdays(date: string, now: Date) {
  let n = 0;
  for (let i = 1; day(i, now) <= date && i < 60; i++)
    if (new Date(day(i, now) + "T12:00").getDay() % 6) n++;
  return n;
}

export function inboxItems(db: DB, now = new Date()): InboxItem[] {
  const p = db.prefs;
  const live = active(db.items).filter((d) => !d.trash);
  const get = (id?: string) => live.find((d) => d.id === id);
  const today = day(0, now);
  const until = day(p.alerts === "Esta semana" ? 7 : 0, now);
  const deadlines = live
    .filter(
      (t) =>
        t.kind === "task" &&
        p.alerts !== "Desactivar" &&
        t.status !== "Hecha" &&
        t.confirmed !== false &&
        !!t.date &&
        t.date.slice(0, 10) <= until,
    )
    .map((t): InboxItem => {
      const date = t.date!.slice(0, 10);
      const n = workdays(date, now);
      return {
        id: "deadline:" + t.id,
        type: "deadline_soon",
        group: "review",
        values: {
          plazo: t.name,
          vence:
            date < today
              ? "está vencido"
              : date === today
                ? "vence hoy"
                : `vence en ${n} ${n === 1 ? "día hábil" : "días hábiles"}`,
        },
        matterId: t.matter,
        targetId: t.id,
        at: t.at,
      };
    });
  // Who was asked, else the client's contact person, else the client.
  const sender = (delivery: (typeof live)[number]) => {
    const share = get(delivery.parent);
    const client = get(get(delivery.matter)?.client);
    return (
      (share?.kind === "share" ? share.recipient : undefined) ||
      (client?.kind === "client" ? client.contact : undefined) ||
      client?.name
    );
  };
  // One notice per request, however many answers and files it brought.
  const answered = new Set<string>();
  const deliveries = live
    .filter((d) => {
      if (d.kind !== "delivery" || p.delivery === "No") return false;
      if (d.status !== "Por revisar") return false;
      const request = d.parent ?? d.id;
      if (answered.has(request)) return false;
      answered.add(request);
      return true;
    })
    .map((d): InboxItem => ({
      id: "delivery:" + d.id,
      type: "client_response",
      group: "review",
      values: { cliente: sender(d) ?? d.name },
      matterId: d.matter,
      targetId: d.id,
      at: d.at,
    }));
  const reports = live
    .filter((d) => d.type === "agent-report")
    .slice(0, 4)
    .map((d): InboxItem => ({
      id: "report:" + d.id,
      type: "report",
      group: "review",
      values: { documento: d.name },
      matterId: d.matter,
      from: { type: "agent" },
      targetId: d.id,
      at: d.at,
    }));
  // The server writes the notices into the `inbox` record.
  const inbox = held(db.items, "inbox");
  // A notice about dates or a card asks for nothing once they are decided.
  const agenda = held(db.items, "agenda");
  const card = (n: InboxItem) => {
    const chat = get(n.targetId);
    return (
      chat?.kind === "chat" &&
      !!pendingCard(chat.messages ?? [], n.type === "approval")
    );
  };
  const served = (inbox?.notices ?? []).filter((n) =>
    n.type === "approval" || (n.type === "confirmation" && !n.values.propuestas)
      ? card(n)
      : n.type === "deadline_recalculated"
        ? agenda?.recalculations?.some((r) => (r as Id).id === n.targetId)
        : !n.values.propuestas ||
          agenda?.proposals?.some((s) => {
            const set = s as { docId?: string; items?: unknown[] };
            return set.docId === n.targetId && !!set.items?.length;
          }),
  );
  const archived = inbox?.archived?.[memberOf(db)] ?? [];
  const firm = firmOf(db.items, p);
  const usage = usageInbox(db.items, sessionOf(firm, p), firm, now.getTime());
  const reset = usage.resetAt;
  const paused = pausedRuns(
    live.filter((d) => d.kind === "chat"),
    reset,
  ).map((r) => ({ ...r, detail: r.detail ?? get(r.matter)?.name }));
  const resumable: InboxItem[] = paused.length
    ? [
        {
          id: "runs:" + reset,
          type: "runs_ready",
          group: "decision",
          values: {
            n: String(paused.length),
            detalle: resetLine(reset, now),
          },
          targetId: "",
          at: reset,
          runs: paused,
        },
      ]
    : [];
  return [
    ...resumable,
    ...usage.items,
    ...served,
    ...deadlines,
    ...deliveries,
    ...reports,
  ].filter((i) => !archived.includes(i.id));
}

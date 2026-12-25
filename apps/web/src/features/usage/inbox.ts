/** What plan and usage put in the Bandeja, and when the week last reset. */
import type { Entity, FirmData, Preferences } from "../../contracts";
import { canBuy } from "../firm/model";
import { atShort, money, planOf, usageNotices } from "./model";
import { readUsage } from "./read";

export function usageInbox(
  items: Entity[],
  prefs: Preferences,
  firm: FirmData,
  now: number,
) {
  const data = readUsage(items, now);
  const me = firm.members.find((m) => m.id === prefs.memberId);
  if (!data || me?.external || prefs.external === "Sí" || prefs.guest)
    return { resetAt: 0, items: [] };
  const request = data.request;
  const who = firm.members.find((m) => m.id === request?.by)?.name ?? "";
  const decides =
    request?.type === "reset" ? canBuy(firm, me) : me?.role === "admin";
  return {
    // A run paused before this instant may be resumed by a person.
    resetAt: data.week.startedAt <= now ? data.week.startedAt : 0,
    items: [
      ...(request && decides
        ? [
            {
              id: `usage:request:${request.at}`,
              type:
                request.type === "reset"
                  ? ("reset_request" as const)
                  : ("ceiling_reached" as const),
              group: "decision" as const,
              values: {
                persona: who,
                precio: String(planOf(data.planId)!.reset),
                titulo:
                  request.type === "reset"
                    ? `${who} pide un restablecimiento · ${money(planOf(data.planId)!.reset)}`
                    : `${who} llegó a su tope y pide más`,
                detalle: [
                  request.about &&
                    request.about + " en pausa · no se reanuda sola",
                  request.type === "reset" &&
                    `sin costo si esperan ${atShort(data.week.resetsAt)}`,
                ]
                  .filter(Boolean)
                  .join(" · "),
              },
              targetId: request.runId ?? "",
              at: request.at,
            },
          ]
        : []),
      ...usageNotices(data).map((n) => ({
        id: n.id,
        type: n.type,
        group: "review" as const,
        values: { titulo: n.title, detalle: n.detail },
        targetId: "",
        at: data.week.startedAt,
      })),
    ],
  };
}

/** The reset a request asks for, bought for the run it was asked from alone. */
export const resetAsk = (item: { targetId: string }) => ({
  kind: "reset" as const,
  runId: item.targetId || undefined,
});

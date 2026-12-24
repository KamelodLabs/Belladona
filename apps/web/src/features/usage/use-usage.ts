/** The usage on screen and the only ways the screens change it. */
import { pausedRuns } from "../agent/model";
import { resumeRun } from "../agent/rules";
import { useFirm } from "../firm/use-firm";
import { find, prefs, update } from "../overview/store";
import { pricing } from "./config";
import {
  atShort,
  buyReset,
  changePlan,
  money,
  pauseReason,
  planOf,
  resetOffer,
  type UsageData,
} from "./model";
import { readUsage } from "./read";

// ponytail: the server estimates each review; a fixed share per cell stands in.
const perCell = 18 / 112;
// Read outside render.
export const clockNow = () => Date.now();

export function useUsage() {
  const firm = useFirm();
  const data = readUsage(firm.p.usage, clockNow());
  const write = (next: UsageData) => prefs({ usage: JSON.stringify(next) });
  /** A billing change: gated by the firm's permissions and written to audit. */
  const audited = (verb: string, object: string) =>
    !!firm.act({ type: "billed", verb, object });
  function resume(runId: string) {
    const chat = find(runId);
    // A run that is no longer waiting is left alone.
    if (chat?.kind === "chat" && pausedRuns([chat], Infinity).length)
      void update(runId, { messages: resumeRun(chat.messages ?? []) }, "");
  }
  return {
    firm,
    data,
    write,
    paused: data && pauseReason(data, firm.me),
    estimateFrom: pricing.estimateFrom,
    /** What a table review is estimated against. */
    input:
      data && firm.me
        ? JSON.stringify({
            used: data.used,
            percentPerCell: perCell / planOf(data.planId)!.multiplier,
            own: data.members[firm.me.id] ?? 0,
            cap: firm.me.ceiling,
            reset: atShort(data.week.resetsAt),
          })
        : undefined,
    offer: () => data && resetOffer(data, firm.data, firm.me, clockNow()),
    /**
     * The server charges and sets the reset instant. It receives `key` as the
     * idempotency key, so one attempt buys once.
     */
    buy(key: string, runId?: string) {
      if (!data) return;
      const next = buyReset(data, firm.data, firm.me, clockNow(), key);
      if (!next) return;
      const paid = next.receipts[0]!.total;
      if (!audited("compró un restablecimiento de uso", money(paid))) return;
      write(next);
      if (runId) resume(runId);
      return paid;
    },
    plan(planId: string) {
      const next = data && changePlan(data, firm.data, firm.me, planId);
      if (!next) return false;
      const name = planOf(planId)!.name;
      if (
        !audited(
          next.change ? "programó el cambio a" : "cambió el plan a",
          name,
        )
      )
        return false;
      write(next);
      return true;
    },
    billing(patch: Partial<UsageData>, verb: string, object: string) {
      if (!data || !firm.buyer || !audited(verb, object)) return false;
      write({ ...data, ...patch });
      return true;
    },
    /** A request charges nothing: it only asks whoever may decide. */
    ask(type: "reset" | "raise_ceiling", runId?: string) {
      if (!data || !firm.me) return;
      write({
        ...data,
        request: {
          type,
          by: firm.me.id,
          at: clockNow(),
          runId,
          about: runId ? find(runId)?.name : undefined,
        },
      });
    },
    withdraw: () => data && write({ ...data, request: undefined }),
  };
}
export type Usage = ReturnType<typeof useUsage>;

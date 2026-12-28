/** The usage on screen and the only ways the screens change it. */
import { RepositoryError, type UsageCommand } from "../../contracts";
import { useFirm } from "../firm/use-firm";
import { decide, toast, useApp } from "../overview/store";
import { pricing } from "./config";
import {
  atShort,
  pauseReason,
  planOf,
  resetOffer,
  type UsageData,
} from "./model";
import { usagePort } from "./port";
import { readUsage } from "./read";

// ponytail: the server estimates each review; a fixed share per cell stands in.
const perCell = 18 / 112;
// Read outside render.
export const clockNow = () => Date.now();

export function useUsage() {
  const firm = useFirm();
  const data = readUsage(useApp().db.items, clockNow());
  /** Resolves with the new record, or with the refusal, message included. */
  async function send(
    command: UsageCommand,
  ): Promise<UsageData | RepositoryError> {
    try {
      return await decide("usage:" + JSON.stringify(command), () =>
        usagePort.send(command),
      );
    } catch (error) {
      if (!(error instanceof RepositoryError)) throw error;
      return error;
    }
  }
  /** For the controls with no place of their own to show a refusal. */
  async function command(value: UsageCommand) {
    const result = await send(value);
    if (result instanceof RepositoryError) toast(result.message);
  }
  return {
    firm,
    data,
    send,
    command,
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
  };
}
export type Usage = ReturnType<typeof useUsage>;

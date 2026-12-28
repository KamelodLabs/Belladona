/** Plan and usage commands: the server decides them; locally the rules do. */
import {
  RepositoryError,
  isEntity,
  type Entity,
  type FirmData,
  type FirmMember,
  type Mutation,
  type Repository,
  type UsageCommand,
} from "../../contracts";
import { pausedRuns } from "../agent/model";
import { resumeRun } from "../agent/rules";
import { firmChange } from "../firm/port";
import { actorOf, canBuy } from "../firm/model";
import { firmOf, sessionOf } from "../firm/data";
import { apiBase } from "../overview/config";
import { httpClient } from "../overview/http-repository";
import { everything, repository } from "../overview/repository";
import { buyReset, changePlan, money, planOf, type UsageData } from "./model";
import { readUsage } from "./read";

export type UsagePort = {
  /** Resolves with the usage as stored after the command. */
  send(command: UsageCommand): Promise<UsageData>;
};

const declined = "Tu banco rechazó el pago";
const refuse = (message = "No tienes permiso para hacer esto."): never => {
  throw new RepositoryError("forbidden", message);
};
const day = (at: number) => new Date(at).toISOString().slice(0, 10);

/** The record after one command, and what the audit log says of it. */
function decided(
  data: UsageData,
  firm: FirmData,
  me: FirmMember,
  command: UsageCommand,
  now: number,
  about?: string,
): { next: UsageData; audit?: [verb: string, object: string] } {
  const plan = planOf(data.planId)!.name;
  const billing = (patch: Partial<UsageData>, verb: string) => {
    if (!canBuy(firm, me)) refuse();
    return {
      next: { ...data, ...patch },
      audit: [verb, plan] as [string, string],
    };
  };
  switch (command.type) {
    case "buy-reset": {
      const next = buyReset(data, firm, me, now, command.key);
      if (!next)
        return refuse(
          data.card?.refuses ? declined : "No se puede restablecer",
        );
      if (next === data) return { next };
      return {
        next,
        audit: [
          "compró un restablecimiento de uso",
          money(next.receipts[0]!.total),
        ],
      };
    }
    case "plan": {
      const next = changePlan(data, firm, me, command.planId, now);
      if (!next) return refuse(data.card?.refuses ? declined : undefined);
      const verb = next.change ? "programó el cambio a" : "cambió el plan a";
      return { next, audit: [verb, planOf(command.planId)!.name] };
    }
    case "cancel-change":
      return billing({ change: undefined }, "deshizo el cambio de plan");
    case "annual":
      return billing(
        { cadence: "annual" },
        "cambió a facturación anual el plan",
      );
    case "cancel":
      return billing(
        {
          billing: {
            state: "cancelling",
            ends:
              "nextCharge" in data.billing
                ? data.billing.nextCharge
                : day(data.week.resetsAt),
          },
        },
        "canceló el plan",
      );
    case "activate": {
      if (data.card?.refuses) return refuse(declined);
      const next = new Date(now);
      next.setMonth(next.getMonth() + 1);
      return billing(
        {
          billing: {
            state: "trial_ended",
            chargedOn: day(now),
            nextCharge: day(next.getTime()),
          },
        },
        "activó el plan",
      );
    }
    case "request":
      return {
        next: {
          ...data,
          request: {
            type: command.request,
            by: me.id,
            at: now,
            runId: command.runId,
            about,
          },
        },
      };
    case "withdraw":
      return { next: { ...data, request: undefined } };
  }
}

export function localUsage(
  store: Repository,
  now = () => Date.now(),
): UsagePort {
  return {
    async send(command) {
      const items = await everything(store);
      const prefs = await store.preferences();
      const firm = firmOf(items, prefs);
      const me = actorOf(firm, sessionOf(firm, prefs));
      const data = readUsage(items, now());
      if (!data || !me || me.external) return refuse();
      const run =
        "runId" in command
          ? items.find((d) => d.id === command.runId)
          : undefined;
      const { next, audit } = decided(
        data,
        firm,
        me,
        command,
        now(),
        run?.name,
      );
      const record = items.find((d) => d.id === "usage")!;
      const at = Date.now();
      const mutations: Mutation[] = [
        {
          op: "put",
          entity: { ...record, data: next, at } as Entity,
          expectedAt: record.at,
        },
      ];
      if (audit)
        mutations.push(
          ...(
            await firmChange(store, {
              type: "billed",
              verb: audit[0],
              object: audit[1],
            })
          ).mutations,
        );
      // Buying from a paused run resumes that one; a run not waiting stays.
      if (
        command.type === "buy-reset" &&
        run?.kind === "chat" &&
        pausedRuns([run], Infinity).length
      )
        mutations.push({
          op: "put",
          entity: { ...run, messages: resumeRun(run.messages ?? []), at },
          expectedAt: run.at,
        });
      await store.batch(mutations);
      return next;
    },
  };
}

export function httpUsage(baseUrl: string, request?: typeof fetch): UsagePort {
  const { send, read } = httpClient(baseUrl, request);
  return {
    async send(command) {
      const saved = await read(
        await send("POST", "usage/commands", command),
        (v): v is Entity & { kind: "usage"; data: UsageData } =>
          isEntity(v) && v.kind === "usage" && !!v.data,
      );
      return saved.data;
    },
  };
}

export const usagePort = apiBase ? httpUsage(apiBase) : localUsage(repository);

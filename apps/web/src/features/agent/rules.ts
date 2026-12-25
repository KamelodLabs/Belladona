import type {
  AgentEvent,
  Authority,
  Confirmation,
  Message,
} from "../../contracts";

const outbound = ["send", "share", "export"];
const never = [...outbound, "publish_playbook", "buy_reset"];

/**
 * What this person may do with a confirmation. `Externo` is a flag, not a
 * role: it never confirms anything outbound, approves, publishes or buys.
 * The server repeats this check; here it only decides what to draw.
 */
export function canAct(
  c: Pick<Confirmation, "action" | "authority" | "outbound">,
  person: { external?: boolean },
): Authority {
  if (person.external && (c.outbound || never.includes(c.action)))
    return "denied";
  return c.authority;
}

/** A blocking warning stops whatever would leave, for everyone. */
export function isBlocked(
  c: Pick<Confirmation, "action" | "option" | "outbound">,
  send: boolean,
) {
  // An option only leaves something out when the action itself stays inside.
  const leaves = outbound.includes(c.action) || !c.option || send;
  return !!c.outbound && leaves && c.outbound.warnings.some((w) => w.blocking);
}

/**
 * A double click or a repeated Enter runs the action once. An action that
 * resolves with `false` did not happen and may be tried again.
 */
export function confirmOnce<A extends unknown[]>(act: (...args: A) => unknown) {
  let done = false;
  return (...args: A) => {
    if (done) return;
    done = true;
    const outcome = act(...args);
    if (outcome instanceof Promise)
      void outcome.then((ran) => {
        if (ran === false) done = false;
      });
  };
}

/** The stored log with a confirmation as it now stands. */
export function settle(
  events: AgentEvent[],
  confirmation: Confirmation,
): AgentEvent[] {
  return events.map((e) => {
    if (e.type === "confirmation") return { ...e, confirmation };
    if (e.type !== "turn_done") return e;
    const reason =
      confirmation.state !== "pending"
        ? "complete"
        : confirmation.approval?.state === "pending"
          ? "awaiting_approval"
          : "awaiting_confirmation";
    return { ...e, reason };
  });
}

/** The stored messages with their paused run started again by a person. */
export function resumeRun(messages: Message[]): Message[] {
  const last = messages.at(-1);
  if (!last?.events) return messages;
  const { turnId } = last.events[0]!;
  const kept = last.events.filter((e) => e.type !== "turn_done");
  const seq = last.events.length;
  const events: AgentEvent[] = [
    ...kept,
    { type: "turn_done", reason: "paused", seq, turnId },
    { type: "resumed", cause: "person", seq: seq + 1, turnId },
  ];
  return [...messages.slice(0, -1), { ...last, events }];
}

/** The stored messages with a run that nothing is driving closed by a person. */
export function stopRun(messages: Message[]): Message[] {
  const last = messages.at(-1);
  const events = last?.events;
  if (!events?.length || events.some((e) => e.type === "turn_done"))
    return messages;
  const { turnId } = events[0]!;
  return [
    ...messages.slice(0, -1),
    {
      ...last!,
      events: [
        ...events,
        {
          type: "turn_done",
          reason: "stopped",
          seq: events.at(-1)!.seq + 1,
          turnId,
        },
      ],
    },
  ];
}

// The local engine as an event producer. It yields the contract's turn events
// (contracts/agent.ts), so the interface cannot tell it from the Go backend.
import type {
  AgentEvent,
  Citation,
  Message,
  StepKind,
  StoredCitation,
} from "../../contracts";
import { fold } from "./model";

type Distribute<T> = T extends unknown ? Omit<T, "seq" | "turnId"> : never;
export type Body = Distribute<AgentEvent>;
export type Outcome =
  { message: Message } | { ask: { prompt: string; choices?: string[] } };

/** Labels written by the local planner map to the step kinds the contract defines. */
export function stepKind(label: string): StepKind {
  const key = fold(label);
  if (/^buscar/.test(key)) return "search";
  if (/^(leer|revisar)\b/.test(key)) return "read";
  if (
    /^(consultar|comprobar|guardar|actualizar|aplicar|programacion)/.test(key)
  )
    return "tool";
  return "reasoning";
}

/** Text in pieces of about three words that join back into the original. */
export function chunks(text: string) {
  const words = text.split(/(?<=\s)(?=\S)/);
  const out: string[] = [];
  for (let i = 0; i < words.length; i += 3)
    out.push(words.slice(i, i + 3).join(""));
  return text ? out : [];
}

const STEP_MS = 220;
const CHUNK_MS = 18;
const STREAM_MS = 3500;

/**
 * One turn as an async iterable. `work` decides the outcome and may emit steps
 * while it runs. `pace()` scales the pauses and is read before each pause: 0 is
 * instant (reduced motion, or a turn nobody is watching). Aborting `signal` ends the turn as stopped.
 */
export async function* turnEvents(options: {
  turnId: string;
  chatId: string;
  question: string;
  pace: () => number;
  signal?: AbortSignal;
  work: (emit: (body: Body) => void) => Promise<Outcome | undefined>;
}): AsyncGenerator<AgentEvent> {
  const { turnId, signal } = options;
  let seq = 0;
  const stamp = (body: Body) => ({ ...body, seq: ++seq, turnId }) as AgentEvent;
  const stop = () => stamp({ type: "turn_done", reason: "stopped" });
  const pause = (ms: number) =>
    ms > 0 && !signal?.aborted
      ? new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, ms);
          signal?.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
        })
      : Promise.resolve();

  const queue: Body[] = [];
  let wake: (() => void) | undefined;
  let live = 0;
  let settled: { outcome?: Outcome; error?: unknown } | undefined;
  signal?.addEventListener("abort", () => wake?.(), { once: true });
  yield stamp({
    type: "turn_start",
    chatId: options.chatId,
    question: options.question,
  });
  options
    .work((body) => {
      if (body.type === "step_start") live++;
      queue.push(body);
      wake?.();
    })
    .then(
      (outcome) => (settled = { outcome }),
      (error) => (settled = { error }),
    )
    .then(() => wake?.());
  for (;;) {
    while (queue.length) yield stamp(queue.shift()!);
    if (signal?.aborted) return yield stop();
    if (settled) break;
    await new Promise<void>((resolve) => (wake = resolve));
  }
  if (settled.error !== undefined) {
    const error = settled.error;
    yield stamp({
      type: "error",
      error: {
        code: "unavailable",
        message:
          error instanceof Error && error.message
            ? error.message
            : "No se pudo completar la consulta.",
        requestId: "local",
      },
    });
    return yield stamp({ type: "turn_done", reason: "error" });
  }
  const outcome = settled.outcome;
  if (!outcome) return yield stamp({ type: "turn_done", reason: "error" });
  if ("ask" in outcome) {
    yield stamp({ type: "ask_input", inputId: "i-" + turnId, ...outcome.ask });
    return yield stamp({ type: "turn_done", reason: "awaiting_input" });
  }
  const message = outcome.message;
  await pause(STEP_MS * options.pace());
  // Steps the work already emitted are not played again.
  for (const [i, label] of live ? [] : (message.steps ?? []).entries()) {
    if (signal?.aborted) return yield stop();
    const stepId = "s" + i;
    yield stamp({ type: "step_start", stepId, kind: stepKind(label), label });
    await pause(STEP_MS * options.pace());
    yield stamp({ type: "step_done", stepId, ok: true });
  }
  const pieces = chunks(message.a);
  const gap = Math.min(CHUNK_MS, STREAM_MS / Math.max(1, pieces.length));
  for (const text of pieces) {
    if (signal?.aborted) return yield stop();
    yield stamp({ type: "content_delta", text });
    await pause(gap * options.pace());
  }
  if (signal?.aborted) return yield stop();
  for (const stored of message.citations ?? []) {
    const citation: Partial<StoredCitation> & Citation = {
      ...stored,
      human: { state: "unverified" },
    };
    // The answer offset and the captured text stay with the saved message.
    delete citation.at;
    delete citation.text;
    yield stamp({ type: "cited", citation });
  }
  for (const range of message.unsourced ?? [])
    yield stamp({ type: "unsourced", ...range });
  for (const p of message.proposals ?? [])
    yield stamp({
      type: "edit_proposal",
      proposalId: p.proposalId,
      docId: p.docId,
      before: p.before,
      after: p.after,
      rationale: p.rationale,
    });
  yield stamp({ type: "turn_done", reason: "complete" });
}

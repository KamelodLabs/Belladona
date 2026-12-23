import type { Chat, Message } from "../../contracts";
import { isAgentEvent } from "../../contracts";
import { newTurn, reduceTurn, turnOf, type Turn } from "../overview/agent-turn";

// Replayed once per message, so its citations keep their identity.
const replayed = new WeakMap<Message, Turn>();

/** A stored message as a turn. Stored events are checked again before use. */
export function turnFrom(msg: Message): Turn {
  if (!msg.events) return turnOf(msg);
  let turn = replayed.get(msg);
  if (!turn) {
    turn = msg.events.filter(isAgentEvent).reduce(reduceTurn, newTurn(msg.q));
    replayed.set(msg, turn);
  }
  return turn;
}

export type Tone = "review" | "unverified" | "done" | "accent" | "issue";
export type ChatState = { label: string; tone: Tone };

/** Where a conversation stands, from the point that needs the person. */
export function chatState(chat: Pick<Chat, "messages" | "counts">): ChatState {
  const last = chat.messages?.at(-1);
  const turn = last && turnFrom(last);
  const say = (label: string, tone: Tone) => ({ label, tone });
  switch (turn?.phase) {
    case "running":
      return say("Trabajando", "accent");
    case "awaiting_confirmation":
      return say("Esperando tu confirmación", "review");
    case "awaiting_approval":
      return say("Esperando aprobación", "review");
    case "awaiting_input":
      return say("Esperando tu respuesta", "review");
    case "paused":
      return say("En pausa", "review");
    case "error":
    case "stopped":
      return say("Se interrumpió", "issue");
  }
  if (turn?.coverage) return say("Sin cobertura", "review");
  const open =
    turn?.toVerify?.filter((i) => !i.startsWith("Sin fuente")).length ??
    chat.counts?.unverified ??
    0;
  return open
    ? say(
        open + (open === 1 ? " punto" : " puntos") + " por verificar",
        "unverified",
      )
    : say("Terminada", "done");
}

const day = (at: number) => new Date(at).setHours(0, 0, 0, 0);
const daysAgo = (at: number, now: number) =>
  Math.round((day(now) - day(at)) / 86_400_000);

/** A week starts on Monday. */
export const group = (at: number, now: number) =>
  daysAgo(at, now) <= 0
    ? "Hoy"
    : daysAgo(at, now) <= (new Date(now).getDay() + 6) % 7
      ? "Esta semana"
      : "Anteriores";

export function when(at: number, now: number) {
  const ago = daysAgo(at, now);
  if (ago === 1) return "ayer";
  const date = new Date(at);
  if (ago <= 0) {
    const minutes = Math.round((now - at) / 60_000);
    return minutes < 30
      ? "hace " + Math.max(1, minutes) + " min"
      : date.toLocaleTimeString("es-MX", {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        });
  }
  return date
    .toLocaleDateString("es-MX", {
      day: "numeric",
      month: "short",
      year:
        date.getFullYear() === new Date(now).getFullYear()
          ? undefined
          : "numeric",
    })
    .replace(/\./g, "");
}

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Search looks at titles and messages. */
export function matches(chat: Chat, query: string) {
  const text = [
    chat.name,
    ...(chat.messages ?? []).flatMap((m) => [m.q, m.a, turnFrom(m).text]),
  ].join(" ");
  return plain(text).includes(plain(query.trim()));
}

export type Row = {
  chat: Chat;
  id: string;
  title: string;
  matter: string;
  place?: string;
  state: ChatState;
  when: string;
  group: string;
};

export const rows = (
  chats: Chat[],
  matterName: (id?: string) => string,
  now: number,
  place: (id?: string) => string | undefined = () => undefined,
): Row[] =>
  chats
    .toSorted((a, b) => b.at - a.at)
    .map((chat) => ({
      chat,
      id: chat.id,
      title: chat.name,
      matter: matterName(chat.matter),
      place: place(chat.matter),
      state: chatState(chat),
      when: when(chat.at, now),
      group: group(chat.at, now),
    }));

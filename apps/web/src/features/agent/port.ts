/**
 * What a person decides about an action the agent waits on. The server decides
 * it; locally the rules do.
 */
import {
  RepositoryError,
  isEntity,
  type Chat,
  type Confirmation,
  type ConfirmationCommand,
  type ConfirmationResult,
  type Entity,
  type Mutation,
  type Repository,
} from "../../contracts";
import { apiBase } from "../overview/config";
import { httpClient } from "../overview/http-repository";
import { row, seesInternal } from "../overview/model";
import { everything, repository } from "../overview/repository";
import { turnFrom } from "./model";
import { canAct, isBlocked, resumeRun, settle } from "./rules";

export type ConfirmationPort = {
  send(command: ConfirmationCommand): Promise<ConfirmationResult>;
};

function refuse(
  message = "No tienes permiso para hacer esto.",
  code: "forbidden" | "conflict" = "forbidden",
): never {
  throw new RepositoryError(code, message);
}
const gone = () => refuse("La acción ya no está pendiente.", "conflict");

/** The action once a person ran it, with what it says it did. */
function done(c: Confirmation, send: boolean): Confirmation {
  const count = c.items?.length ?? 0;
  const sent = !!c.outbound && (!c.option || send);
  const to = c.outbound?.recipients[0]?.name;
  return {
    ...c,
    state: "done",
    result: c.result ?? {
      summary: count
        ? count + " plazos creados en la Agenda"
        : "Envío registrado para " + to,
      note: count
        ? (sent ? "Envié el resumen a " + to + ". " : "") +
          "Los plazos los revisas y marcas como verificados desde la Agenda del expediente."
        : "Nada más salió del despacho.",
      undo: count ? "Deshacer plazos" : undefined,
    },
  };
}

export function localConfirmations(store: Repository): ConfirmationPort {
  return {
    async send(command) {
      const items = await everything(store);
      const prefs = await store.preferences();
      if (prefs.role === "Lector" || !seesInternal(prefs))
        return refuse("Tu perfil es de solo lectura");
      const external = prefs.external === "Sí";
      const chat = items.find(
        (d): d is Entity & Chat =>
          d.id === command.chatId && d.kind === "chat" && !d.trash,
      );
      if (!chat) return gone();
      const messages = chat.messages ?? [];
      const at = Date.now();
      const tasks: Entity[] = [];
      const mutations: Mutation[] = [];
      let next = messages;

      if (command.type === "resume") {
        const last = messages.at(-1);
        if (!last || turnFrom(last).phase !== "paused") return gone();
        next = resumeRun(messages);
      } else {
        const inbox = command.type === "approve" || command.type === "reject";
        const index = messages.findLastIndex((m) => {
          const c = m.events && turnFrom(m).confirmation;
          return (
            !!c &&
            (!("turnId" in command)
              ? c.state === "pending" && c.approval?.state === "pending"
              : m.events![0]!.turnId === command.turnId &&
                c.id === command.confirmationId)
          );
        });
        if (inbox && external) return refuse();
        // ponytail: a sample notice may have no card behind it; then only the
        // answer is taken. The server resolves the notice it issued.
        if (index < 0) {
          if (inbox) return { chat, tasks: [] };
          return gone();
        }
        const message = messages[index]!;
        const stored = turnFrom(message).confirmation!;
        if (stored.state !== "pending") return gone();
        const put = (c: Confirmation) =>
          messages.map((m, i) =>
            i === index ? { ...m, events: settle(m.events!, c) } : m,
          );
        const run = (c: Confirmation, send: boolean) => {
          if (isBlocked(c, send))
            return refuse(
              "No se puede enviar mientras haya un aviso que bloquea.",
            );
          for (const item of c.items ?? []) {
            const task = row("task", item.name, {
              matter: chat.matter,
              date: item.date + "T12:00",
              owner: item.owner,
              status: "Pendiente",
              tag: "Plazo",
              // A proposed deadline sends no reminders until a person confirms it.
              confirmed: false,
            });
            tasks.push(task);
            mutations.push(
              { op: "put", entity: task },
              {
                op: "put",
                entity: row("event", "Plazo creado · " + task.name, {
                  matter: chat.matter,
                  parent: task.id,
                  owner: prefs.name,
                }),
              },
            );
          }
          next = put(done(c, send));
        };
        switch (command.type) {
          case "confirm": {
            if (canAct(stored, { external }) !== "confirm") return refuse();
            // The person corrects the deadlines; what leaves stays as stored.
            const corrected = stored.items?.map((item) => {
              const mine = command.items?.find((i) => i.id === item.id);
              return mine
                ? {
                    ...item,
                    name: mine.name,
                    date: mine.date,
                    owner: mine.owner,
                  }
                : item;
            });
            run({ ...stored, items: corrected }, command.send);
            break;
          }
          case "request": {
            if (!stored.approval || isBlocked(stored, command.send))
              return refuse(
                "No se puede enviar mientras haya un aviso que bloquea.",
              );
            const approval = {
              ...stored.approval,
              state: "pending" as const,
            };
            // What was left out stays out of what gets approved and later run.
            next = put(
              stored.option && !command.send
                ? {
                    ...stored,
                    verb: "Crear plazos",
                    option: undefined,
                    outbound: undefined,
                    approval: { ...approval, effects: undefined },
                  }
                : { ...stored, approval },
            );
            break;
          }
          case "approve":
            run(stored, true);
            break;
          case "reject":
            next = put({ ...stored, state: "cancelled" });
            break;
          case "cancel":
            next = put(
              stored.approval?.state === "pending"
                ? {
                    ...stored,
                    approval: { ...stored.approval, state: "needed" },
                  }
                : { ...stored, state: "cancelled" },
            );
        }
      }
      const saved = { ...chat, messages: next, at };
      mutations.push({ op: "put", entity: saved, expectedAt: chat.at });
      await store.batch(mutations);
      return { chat: saved, tasks: tasks.map((t) => t.id) };
    },
  };
}

export function httpConfirmations(
  baseUrl: string,
  request?: typeof fetch,
): ConfirmationPort {
  const { send, readAs } = httpClient(baseUrl, request);
  return {
    async send(command) {
      return readAs<ConfirmationResult>(
        await send("POST", "confirmations/commands", command),
        (b) => isEntity(b.chat) && Array.isArray(b.tasks),
      );
    },
  };
}

export const confirmationPort = apiBase
  ? httpConfirmations(apiBase)
  : localConfirmations(repository);

import { expect, test, vi } from "vitest";
import type {
  Confirmation,
  ConfirmationCommand,
  Message,
} from "../../contracts";
import { localRepository } from "../overview/repository";
import { row, type DB, type Item } from "../overview/model";
import { demos } from "./demo";
import { httpConfirmations, localConfirmations } from "./port";
import { turnFrom } from "./model";

const events = demos.confirmacion.events;
const turnId = events[0]!.turnId;
const card = turnFrom({ q: "", a: "", events }).confirmation!;
const blocked: Confirmation = {
  ...card,
  outbound: {
    ...card.outbound!,
    warnings: [{ text: "Falta el poder vigente", blocking: true }],
  },
};
const withCard = (confirmation: Confirmation): Message => ({
  q: "",
  a: "",
  events: events.map((e) =>
    e.type === "confirmation" ? { ...e, confirmation } : e,
  ),
});
const on = { chatId: "c", turnId, confirmationId: card.id };

function setup(
  confirmation: Confirmation = card,
  prefs: DB["prefs"] = { role: "Editor", name: "Ana" },
  messages = [withCard(confirmation)],
) {
  const chat = row("chat", "Chat", { id: "c", messages }) as Item;
  let raw = JSON.stringify({ items: [chat], prefs });
  const storage = {
    getItem: () => raw,
    setItem: (_: string, v: string) => void (raw = v),
  } as unknown as Storage;
  const port = localConfirmations(localRepository(() => storage));
  const read = () => (JSON.parse(raw) as DB).items;
  const stored = () => {
    const c = read().find((d) => d.id === "c")!;
    return c.kind === "chat" ? turnFrom(c.messages!.at(-1)!) : undefined!;
  };
  return { port, read, stored, send: (c: ConfirmationCommand) => port.send(c) };
}

test("confirming creates the corrected deadlines and records the result", async () => {
  const { send, read, stored } = setup();
  const items = card.items!.map((i) => ({ ...i, owner: "Diego Ibarra" }));
  const done = await send({ ...on, type: "confirm", send: true, items });
  expect(done.tasks).toHaveLength(3);
  expect(read().filter((d) => d.kind === "task")).toHaveLength(3);
  expect(read().find((d) => d.kind === "task")).toMatchObject({
    owner: "Diego Ibarra",
    confirmed: false,
  });
  expect(stored().confirmation).toMatchObject({ state: "done" });
  await expect(send({ ...on, type: "confirm", send: true })).rejects.toThrow();
});

test("a blocked outbound action is refused unless it is left out", async () => {
  const { send, read } = setup(blocked);
  await expect(
    send({ ...on, type: "confirm", send: true }),
  ).rejects.toMatchObject({ code: "forbidden" });
  expect(read()).toHaveLength(1);
  await send({ ...on, type: "confirm", send: false });
  expect(read().filter((d) => d.kind === "task")).toHaveLength(3);
});

test("Externo neither confirms an outbound action nor approves one", async () => {
  const external = { role: "Editor", external: "Sí" };
  const { send, read } = setup(card, external);
  for (const command of [
    { ...on, type: "confirm", send: true },
    { chatId: "c", type: "approve", noticeId: "n" },
  ] as ConfirmationCommand[])
    await expect(send(command)).rejects.toMatchObject({ code: "forbidden" });
  expect(read()).toHaveLength(1);
});

test("asking approval without the outbound part stores it without it", async () => {
  const request: Confirmation = {
    ...blocked,
    authority: "request",
    approval: {
      approver: "Mariana Solís",
      title: "Requiere aprobación",
      reason: "Sale del despacho",
      state: "needed",
      effects: [["Destinatario", "Rodrigo Mendoza"]],
    },
  };
  const { send, stored } = setup(request);
  await expect(send({ ...on, type: "request", send: true })).rejects.toThrow();
  await expect(send({ ...on, type: "confirm", send: false })).rejects.toThrow();
  await send({ ...on, type: "request", send: false });
  const kept = stored().confirmation!;
  expect(kept.outbound).toBeUndefined();
  expect(kept.option).toBeUndefined();
  expect(kept.verb).toBe("Crear plazos");
  expect(kept.approval).toMatchObject({ state: "pending" });
  expect(kept.approval?.effects).toBeUndefined();
  // Withdrawing returns it to where it was.
  await send({ ...on, type: "cancel" });
  expect(stored().confirmation?.approval?.state).toBe("needed");
});

test("the inbox answer runs or cancels the pending request of that chat", async () => {
  const waiting: Confirmation = {
    ...card,
    authority: "request",
    approval: {
      approver: "Mariana Solís",
      title: "Requiere aprobación",
      reason: "Sale del despacho",
      state: "pending",
    },
  };
  const yes = setup(waiting);
  await yes.send({ chatId: "c", type: "approve", noticeId: "n" });
  expect(yes.stored().confirmation?.state).toBe("done");
  const no = setup(waiting);
  await no.send({ chatId: "c", type: "reject", noticeId: "n" });
  expect(no.stored().confirmation?.state).toBe("cancelled");
  expect(no.read()).toHaveLength(1);
});

test("only a paused run resumes", async () => {
  const paused: Message = {
    q: "",
    a: "",
    events: demos.pausado.events,
  };
  const { send, stored } = setup(card, undefined, [paused]);
  expect(stored().phase).toBe("paused");
  await send({ chatId: "c", type: "resume" });
  expect(stored().phase).not.toBe("paused");
  await expect(send({ chatId: "c", type: "resume" })).rejects.toMatchObject({
    code: "conflict",
  });
});

const answer = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }));
const command: ConfirmationCommand = { chatId: "c", type: "resume" };

test("the server adapter posts the command and checks the answer", async () => {
  const chat = row("chat", "Chat", { id: "c" });
  const request = answer({ chat, tasks: [] });
  const port = httpConfirmations("https://api.test", request);
  expect(await port.send(command)).toEqual({ chat, tasks: [] });
  expect(request).toHaveBeenCalledWith(
    "https://api.test/v1/confirmations/commands",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify(command),
    }),
  );
});

test("the server adapter keeps the server's refusal", async () => {
  const sends = (request: typeof fetch) =>
    httpConfirmations("https://api.test", request).send(command);
  await expect(
    sends(answer({ code: "unauthorized", message: "x", requestId: "r" }, 401)),
  ).rejects.toMatchObject({ code: "unauthorized" });
  await expect(
    sends(
      answer({ code: "forbidden", message: "No puedes", requestId: "r" }, 403),
    ),
  ).rejects.toMatchObject({ code: "forbidden", message: "No puedes" });
  await expect(
    sends(vi.fn(async () => Promise.reject(new TypeError("offline")))),
  ).rejects.toMatchObject({ code: "unavailable" });
});

test("answering a notice that has nothing pending does not report success", async () => {
  const { send } = setup(card);
  await expect(
    send({ chatId: "c", type: "approve", noticeId: "n" }),
  ).rejects.toMatchObject({ code: "conflict" });
});

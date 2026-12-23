import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { Confirmation, Message } from "../../contracts";
import { demos } from "../agent/demo";
import { ConfirmationCard } from "../agent/cards";
import { isBlocked } from "../agent/rules";
import { useConfirmations } from "./agent-page";

const save = vi.fn();
const chat = { id: "c", kind: "chat" as const, messages: [] as Message[] };
vi.mock("./store", () => ({
  useApp: () => ({ get: () => chat, p: {} }),
  save: (...args: unknown[]) => save(...args),
  download: vi.fn(),
  go: vi.fn(),
  toast: vi.fn(),
  update: vi.fn(),
  visit: vi.fn(),
}));

const msg: Message = {
  q: "",
  a: "",
  events: demos.confirmacion.events,
};
chat.messages = [msg];
const base = demos.confirmacion.events.find((e) => e.type === "confirmation")!;
const c = (base as { confirmation: Confirmation }).confirmation;
const blocked: Confirmation = {
  ...c,
  outbound: {
    ...c.outbound!,
    warnings: [{ text: "Falta el poder vigente", blocking: true }],
  },
};

function handlers(m = msg) {
  let out!: ReturnType<ReturnType<typeof useConfirmations>["handlers"]>;
  function Probe() {
    out = useConfirmations(chat).handlers(m);
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return out;
}
beforeEach(() => save.mockReset());

test("a blocking warning disables the button and says why", () => {
  const out = renderToStaticMarkup(<ConfirmationCard confirmation={blocked} />);
  expect(out).toMatch(/<button[^>]*type="submit"[^>]*disabled/);
  expect(out).toContain(
    "No se puede enviar mientras haya un aviso que bloquea",
  );
});

test("nobody can confirm a blocked outbound action", () => {
  handlers().onConfirm(blocked, true);
  handlers().onConfirm({ ...blocked, option: undefined }, false);
  expect(save).not.toHaveBeenCalled();
});

test("leaving the outbound part out is still allowed", () => {
  handlers().onConfirm(blocked, false);
  expect(save).toHaveBeenCalled();
});

test("nobody can request approval for a blocked outbound action", () => {
  const approval = demos.aprobacion.events.find(
    (e) => e.type === "confirmation",
  ) as { confirmation: Confirmation };
  handlers().onRequest(
    { ...approval.confirmation, outbound: blocked.outbound },
    true,
  );
  expect(save).not.toHaveBeenCalled();
});

test("an option cannot waive the block on an action that itself leaves", () => {
  for (const action of ["send", "share", "export"] as const)
    expect(
      isBlocked({ ...blocked, action, option: "Enviar" }, false),
      action,
    ).toBe(true);
});

const stored = () =>
  (
    save.mock.calls.at(-1)![0] as { messages: Message[] }
  ).messages[0]!.events!.find((e) => e.type === "confirmation") as {
    confirmation: Confirmation;
  };

test("asking approval without the outbound part stores it without it", () => {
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
  handlers().onRequest(request, false);
  const kept = stored().confirmation;
  expect(kept.outbound).toBeUndefined();
  expect(kept.option).toBeUndefined();
  expect(kept.approval).toMatchObject({ state: "pending" });
  expect(kept.approval?.effects).toBeUndefined();
  expect(kept.verb).toBe("Crear plazos");
});

test("executing an approved request checks what was stored", () => {
  const approved: Confirmation = {
    ...blocked,
    option: undefined,
    approval: {
      approver: "Mariana Solís",
      title: "Requiere aprobación",
      reason: "Sale del despacho",
      state: "pending",
    },
  };
  const waiting: Message = {
    ...msg,
    events: msg.events!.map((e) =>
      e.type === "confirmation" ? { ...e, confirmation: approved } : e,
    ),
  };
  chat.messages = [waiting];
  // A caller that hands over a copy without the outbound part changes nothing.
  handlers(waiting).onConfirm({ ...approved, outbound: undefined }, true);
  expect(save).not.toHaveBeenCalled();
  chat.messages = [msg];
});

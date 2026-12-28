import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { Confirmation, Message } from "../../contracts";
import { demos } from "../agent/demo";
import { ConfirmationCard } from "../agent/cards";
import { isBlocked } from "../agent/rules";
import { useConfirmations } from "./agent-page";

const confirmAction = vi.fn<(command: unknown) => Promise<undefined>>();
const chat = { id: "c" };
vi.mock("./store", () => ({
  useApp: () => ({ get: () => undefined, p: {} }),
  download: vi.fn(),
  go: vi.fn(),
  toast: vi.fn(),
  update: vi.fn(),
  visit: vi.fn(),
}));
vi.mock("./confirm", () => ({
  confirmAction: (command: unknown) => confirmAction(command),
}));

const msg: Message = {
  q: "",
  a: "",
  events: demos.confirmacion.events,
};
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
test("a blocking warning disables the button and says why", () => {
  const out = renderToStaticMarkup(<ConfirmationCard confirmation={blocked} />);
  expect(out).toMatch(/<button[^>]*type="submit"[^>]*disabled/);
  expect(out).toContain(
    "No se puede enviar mientras haya un aviso que bloquea",
  );
});

test("the card's decision goes to the port, and a refusal can be retried", async () => {
  expect(await handlers().onConfirm(c, false)).toBe(false);
  expect(confirmAction).toHaveBeenCalledWith({
    chatId: "c",
    turnId: msg.events![0]!.turnId,
    confirmationId: c.id,
    type: "confirm",
    send: false,
    items: c.items,
  });
});

test("an option cannot waive the block on an action that itself leaves", () => {
  for (const action of ["send", "share", "export"] as const)
    expect(
      isBlocked({ ...blocked, action, option: "Enviar" }, false),
      action,
    ).toBe(true);
});

test("a read-only person is offered no decision on a card", () => {
  for (const card of [
    c,
    {
      ...c,
      approval: {
        state: "pending" as const,
        approver: "A",
        title: "",
        reason: "",
      },
    },
  ]) {
    const out = renderToStaticMarkup(
      <ConfirmationCard confirmation={card} readOnly />,
    );
    expect(out).not.toContain("<button");
  }
});

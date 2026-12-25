import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { Chat, Citation, Message } from "../../contracts";
import { newTurn, reduceTurn } from "../overview/agent-turn";
import { ConfirmationCard, Paused } from "./cards";
import { Composer } from "./composer";
import { demos } from "./demo";
import { pausedRuns, turnFrom, withStored } from "./model";
import { resumeRun, stopRun } from "./rules";

const run = (
  id: string,
  name: "pausado" | "fuentes" | "largo",
  at: number,
): Chat => ({
  id,
  kind: "chat",
  name: demos[name].title,
  at,
  messages: [{ q: "q", a: "", events: demos[name].events }],
});

test("only runs paused before the reset are ready, and none starts alone", () => {
  const chats = [run("a", "pausado", 100), run("b", "fuentes", 100)];
  expect(pausedRuns(chats, 0)).toEqual([]);
  expect(pausedRuns(chats, 200).map((r) => r.id)).toEqual(["a"]);
  expect(pausedRuns([run("c", "pausado", 300)], 200)).toEqual([]);
  // Listing them changes nothing.
  expect(turnFrom(chats[0]!.messages![0]!).phase).toBe("paused");
});

test("a person resuming a run takes it out of the list", () => {
  const chat = run("a", "pausado", 100);
  const messages = resumeRun(chat.messages!);
  const events = messages[0]!.events!;
  expect(events.reduce(reduceTurn, newTurn()).phase).toBe("running");
  expect(pausedRuns([{ ...chat, messages }], 200)).toEqual([]);
});

test("the stored capture of a source survives the replay of its events", () => {
  const turn = turnFrom({ q: "q", a: "", events: demos.autoridad.events });
  const stored = turn.citations.map((c) => ({ ...c, text: "Texto guardado" }));
  expect(withStored(turn, stored).citations[1]).toMatchObject({
    text: "Texto guardado",
  });
  expect(
    (withStored(turn, undefined).citations[1] as Citation & { text?: string })
      .text,
  ).toBeUndefined();
  const msg: Message = { q: "q", a: "" };
  expect(msg.citations).toBeUndefined();
});

test("on a phone the chip reads the short matter name", () => {
  const out = renderToStaticMarkup(
    <Composer
      value=""
      phone
      locked
      matters={[
        { id: "plaza", name: "Arrendamiento Plaza Reforma", short: "Plaza" },
      ]}
      matter="plaza"
      docs={[]}
      ids={[]}
      count={4}
    />,
  );
  expect(out).toContain("Plaza · 4 documentos");
  expect(out).toContain("Pregunta o pide una redacción");
});

test("nothing that stays behind draws no row for it", () => {
  const out = renderToStaticMarkup(
    <ConfirmationCard
      confirmation={{
        id: "e",
        action: "send",
        title: "Enviar",
        verb: "Confirmar envío",
        will: ["Se envía."],
        wont: [],
        outbound: {
          recipients: [{ name: "R", address: "r@x.mx" }],
          leaves: "Propuesta",
          stays: "",
          warnings: [],
        },
        authority: "confirm",
        state: "pending",
      }}
    />,
  );
  expect(out).toContain("Qué sale");
  expect(out).not.toContain("Qué no sale");
});

test("a phone composer shows the lock while the agent works", () => {
  const draw = (running: boolean) =>
    renderToStaticMarkup(
      <Composer
        value=""
        phone
        locked
        running={running}
        matters={[{ id: "plaza", name: "Plaza" }]}
        matter="plaza"
        docs={[]}
        ids={[]}
        count={4}
      />,
    );
  expect(draw(true)).toContain("lucide-lock");
  expect(draw(true)).not.toContain("lucide-chevron-down");
  expect(draw(false)).toContain("lucide-chevron-down");
});

test("nothing can be attached while the agent works", () => {
  const out = renderToStaticMarkup(
    <Composer value="" running matters={[]} matter="" docs={[]} ids={[]} />,
  );
  expect(out).toMatch(
    /<button(?=[^>]*aria-label="Adjuntar)(?=[^>]*disabled)[^>]*>/,
  );
});

test("a paused run says how many files wait for processing", () => {
  const draw = (queued?: number) =>
    renderToStaticMarkup(
      <Paused
        pause={{ reason: "weekly_limit", done: [], pending: ["Redactar"] }}
        queued={queued}
      />,
    );
  expect(draw(3)).toContain(
    "3 archivos recién subidos esperan en cola de procesamiento",
  );
  expect(draw(1)).toContain(
    "1 archivo recién subido espera en cola de procesamiento",
  );
  expect(draw(0)).not.toContain("en cola");
});

test("stopping a stored run that is still marked as working closes it", () => {
  const messages = [{ q: "q", a: "", events: demos.trabajando.events }];
  const stopped = stopRun(messages);
  expect(turnFrom(stopped[0]!).phase).toBe("stopped");
  // A run that already ended is left as it is.
  expect(stopRun(stopped)).toBe(stopped);
});

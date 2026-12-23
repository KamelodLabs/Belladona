import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { Chat, Citation, Message } from "../../contracts";
import { newTurn, reduceTurn } from "../overview/agent-turn";
import { Composer } from "./composer";
import { demos } from "./demo";
import { pausedRuns, turnFrom, withStored } from "./model";
import { resumeRun } from "./rules";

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

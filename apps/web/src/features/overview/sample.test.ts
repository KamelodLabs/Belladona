import { expect, it } from "vitest";
import type { Document, Task } from "../../contracts";
import { agendaCanon, proposals, recalculations } from "../agenda/fixtures";
import { inboxItems, text } from "./inbox";
import { sample } from "./sample";

const agendaTasks = () => agendaCanon().filter((i) => i.kind === "task");

it("opens with the four inbox rows of the frame", () => {
  const rows = inboxItems(sample(), new Date("2027-01-12T11:00:00"));
  expect(rows.map(text)).toEqual([
    "El agente espera tu confirmación para enviar el addendum",
    "Fernanda Rueda pide aprobar un envío a la contraparte",
    "Revisión terminada: 4 celdas por revisar",
    "Rodrigo Mendoza respondió la solicitud",
  ]);
});

it("hangs every row of page 06 from its matter, visible in Mis asuntos", () => {
  const db = sample();
  const tasks = db.items.filter((i): i is Task => i.kind === "task");
  for (const frame of agendaTasks() as Task[]) {
    const row = tasks.find((t) => t.id === frame.id)!;
    expect(row.matter).toBe(frame.matter);
    expect(row.unlisted).toBeFalsy();
    const matter = db.items.find((d) => d.id === row.matter);
    if (matter?.kind !== "case") throw new Error("no matter " + row.matter);
    expect([matter.owner, ...(matter.team ?? [])]).toContain(db.prefs.name);
    // Whoever answers for a matter is not listed in its team as well.
    if (matter.owner === db.prefs.name)
      expect(matter.team ?? []).not.toContain(db.prefs.name);
  }
  expect(JSON.parse(db.prefs.proposals!)).toEqual(proposals);
  expect(JSON.parse(db.prefs.recalculations!)).toEqual(recalculations);
});

it("keeps the matters' own tasks out of the Agenda", () => {
  const rows = new Set(agendaTasks().map((t) => t.id));
  for (const t of sample().items)
    if (t.kind === "task" && !rows.has(t.id)) expect(t.unlisted).toBe(true);
});

it("holds every document the agenda cites, with the quote on its page", () => {
  const db = sample();
  const onPage = (id: string, page: number, quote: string) => {
    const doc = db.items.find((d) => d.id === id) as Document | undefined;
    const sheet = doc?.sheets?.find((s) => s.page === page);
    expect(sheet?.blocks.map((b) => b.text).join("\n")).toContain(
      quote.replaceAll("…", ""),
    );
  };
  for (const t of agendaTasks() as Task[]) {
    for (const id of t.ids ?? [])
      expect(db.items.some((d) => d.id === id)).toBe(true);
    const quote = t.deadline?.trace?.quote;
    if (quote) onPage(quote.docId, quote.page, quote.text);
  }
  for (const set of proposals)
    for (const item of set.items) onPage(set.docId, item.page, item.quote);
});

it("holds each record once", () => {
  const ids = sample().items.map((i) => i.id);
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
});

it("opens a real record from each seeded notice", () => {
  const db = sample();
  for (const notice of inboxItems(db, new Date("2027-01-12T11:00:00")))
    if (notice.type !== "client_response")
      expect(db.items.map((i) => i.id)).toContain(notice.targetId);
});

it("opens no conversation on a question without an answer", () => {
  for (const item of sample().items)
    if (item.kind === "chat")
      for (const m of item.messages ?? [])
        expect(m.a || m.events?.length, item.id).toBeTruthy();
});

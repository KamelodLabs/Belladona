import { expect, it } from "vitest";
import type { Document, Task } from "../../contracts";
import { turnFrom } from "../agent/model";
import { located } from "../documents/model";
import { nextDeadline } from "../matters/model";
import { agendaCanon, proposals, recalculations } from "../agenda/fixtures";
import { inboxItems, text } from "./inbox";
import { held } from "./model";
import { sample } from "./sample";

const agendaTasks = () => agendaCanon().filter((i) => i.kind === "task");

it("opens with the rows of the frame and the ways into the Agenda", () => {
  const rows = inboxItems(sample(), new Date("2027-01-12T11:00:00"));
  expect(rows.map(text)).toEqual([
    "El agente espera tu confirmación para enviar el addendum",
    "Fernanda Rueda pide aprobar un envío a la contraparte",
    "Revisión terminada: 4 celdas por revisar",
    // The ways into the dates read and the dates moved (Agenda).
    "El agente espera tu confirmación para agregar las fechas del Acuerdo del 8 ene a la agenda",
    "Contestación de demanda pasa del 28 ene al 2 feb",
    "Desahogo de vista incidental pasa del 27 ene al 28 ene",
    "Rodrigo Mendoza respondió la solicitud",
  ]);
});

it("hangs every row of page 06 from its matter, visible in Mis asuntos", () => {
  const db = sample();
  const tasks = db.items.filter((i): i is Task => i.kind === "task");
  for (const frame of agendaTasks() as Task[]) {
    const row = tasks.find((t) => t.id === frame.id)!;
    expect(row.matter).toBe(frame.matter);
    const matter = db.items.find((d) => d.id === row.matter);
    if (matter?.kind !== "case") throw new Error("no matter " + row.matter);
    expect([matter.owner, ...(matter.team ?? [])]).toContain(db.prefs.name);
    // Whoever answers for a matter is not listed in its team as well.
    if (matter.owner === db.prefs.name)
      expect(matter.team ?? []).not.toContain(db.prefs.name);
  }
  expect(held(db.items, "agenda")).toMatchObject({
    proposals,
    recalculations,
  });
});

it("lists no made-up deadline for a matter that has its own rows", () => {
  const tasks = sample().items.filter((i): i is Task => i.kind === "task");
  const withRows = new Set((agendaTasks() as Task[]).map((t) => t.matter));
  for (const t of tasks) {
    if (withRows.has(t.matter)) expect(t.id).not.toMatch(/^due-/);
    expect(t.name, t.id).not.toMatch(/^Plazo de /);
  }
});

it("lists the documents of the Documentos frame first", () => {
  const top = sample()
    .items.filter((i) => i.kind === "doc" && !i.trash)
    .sort((a, b) => b.at - a.at)
    .slice(0, 16)
    .map((d) => d.name);
  expect(top).toEqual([
    "Addendum 2026.docx",
    "Contrato de arrendamiento Plaza Reforma.pdf",
    "Carta de terminación.pdf",
    "Demanda ordinaria mercantil.docx",
    "Índice de pruebas documentales.docx",
    "Póliza de fianza.pdf",
    "Contrato de prestación de servicios.docx",
    "Share Purchase Agreement.docx",
    "Supply Agreement.pdf",
    "Demanda de amparo.docx",
    "Suspensión provisional.pdf",
    "Convenio de terminación laboral.docx",
    "Contestación Comercial Nébula.pdf",
    "Dictamen de uso de suelo.pdf",
    "Recibos de nómina 2026.pdf",
    "Acta de entrega 2019.pdf",
  ]);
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
    if (!["client_response", "deadline_recalculated"].includes(notice.type))
      expect(db.items.map((i) => i.id)).toContain(notice.targetId);
});

it("answers every sample conversation with passages that can be found", () => {
  const db = sample();
  for (const item of db.items) {
    // `talk` is the editor's own sample: its document is read as written text.
    if (item.kind !== "chat" || item.id === "talk") continue;
    expect(item.messages?.length, item.id).toBeTruthy();
    for (const m of item.messages ?? []) {
      expect(m.a || m.events?.length, item.id).toBeTruthy();
      expect(m.a, item.id).not.toBe("Listo.");
      if (!m.events) expect(m.citations?.length, item.id).toBeTruthy();
      for (const c of m.citations ?? []) {
        if (
          c.location !== "located" ||
          c.source.type !== "document" ||
          m.events
        )
          continue;
        const { docId } = c.source;
        const doc = db.items.find((d) => d.id === docId) as Document;
        expect(located(doc, c), item.id + " " + c.id).toBe(true);
      }
    }
  }
});

it("counts in a conversation what its citations say", () => {
  for (const item of sample().items) {
    // The frames draw different counts and states for `w-1`.
    if (item.kind !== "chat" || !item.counts || item.id === "w-1") continue;
    const citations = item.messages?.flatMap((m) => m.citations ?? []) ?? [];
    if (item.messages?.some((m) => m.events)) continue;
    const of = (state: string) =>
      citations.filter((c) => c.human.state === state).length;
    for (const [key, state] of [
      ["problem", "problem"],
      ["review", "needs_review"],
      ["verified", "verified"],
      ["unverified", "unverified"],
    ] as const)
      expect(of(state), item.id + " " + key).toBe(item.counts[key] ?? 0);
  }
});

it("has a card behind the approval the inbox offers", async () => {
  const db = sample();
  const notice = inboxItems(db, new Date("2027-01-12T11:00:00")).find(
    (n) => n.type === "approval",
  )!;
  const chat = db.items.find((d) => d.id === notice.targetId);
  const pending = (chat?.kind === "chat" ? (chat.messages ?? []) : []).some(
    (m) => m.events && turnFrom(m).confirmation?.approval?.state === "pending",
  );
  expect(pending).toBe(true);
});

it("opens a document from every key fact of a matter", () => {
  const db = sample();
  for (const item of db.items) {
    if (item.kind !== "case") continue;
    for (const fact of item.facts ?? []) {
      const doc = db.items.find((d) => d.id === fact.cite?.docId) as
        Document | undefined;
      expect(doc?.kind, fact.text).toBe("doc");
      const { page, quote } = fact.cite!;
      if (quote)
        expect(
          doc!.sheets
            ?.find((s) => s.page === page)
            ?.blocks.map((b) => b.text)
            .join("\n"),
          fact.text,
        ).toContain(quote);
    }
  }
});

it("drops an approval notice once nothing waits behind it", () => {
  const db = sample();
  const items = db.items.map((d) =>
    d.id === "h-limite" && d.kind === "chat" ? { ...d, messages: [] } : d,
  );
  expect(
    inboxItems({ ...db, items }, new Date("2027-01-12T11:00:00")).map(
      (n) => n.type,
    ),
  ).not.toContain("approval");
});

it("gives each matter the date of its earliest open Agenda row", () => {
  const db = sample();
  const tasks = db.items.filter(
    (i): i is Task => i.kind === "task" && !i.trash,
  );
  for (const matter of db.items.filter((i) => i.kind === "case")) {
    const open = tasks
      .filter((t) => t.matter === matter.id && t.date && t.status !== "Hecha")
      .map((t) => t.date!)
      .sort();
    expect(nextDeadline(matter.id, tasks)?.date, matter.id).toBe(open[0]);
  }
});

it("finds the quote of every sample citation on the page it cites", () => {
  const db = sample();
  const unfound: string[] = [];
  for (const item of db.items) {
    if (item.kind !== "chat") continue;
    for (const m of item.messages ?? [])
      // What the screen reads: the stored citations, else those of the run.
      for (const c of m.citations?.length
        ? m.citations
        : (m.events ?? []).flatMap((e) =>
            e.type === "cited" ? [e.citation] : [],
          )) {
        const id = item.id + " " + c.id;
        if (c.source.type === "authority") {
          const kept = (c as { text?: string }).text;
          if (c.location === "located") expect(kept, id).toContain(c.quote);
        }
        if (c.source.type !== "document") {
          // No stored text to read: it can never say `Verificada`.
          if (c.location !== "located")
            expect(c.human.state, id).not.toBe("verified");
          continue;
        }
        const { docId } = c.source;
        const doc = db.items.find((d) => d.id === docId) as
          Document | undefined;
        const found = !!doc && c.location === "located" && located(doc, c);
        if (c.location === "located" && !found) unfound.push(id);
        if (!found) expect(c.human.state, id).not.toBe("verified");
      }
  }
  expect(unfound).toEqual([]);
});

it("keeps the text of every saved version of the addendum", () => {
  const doc = sample().items.find((i) => i.id === "addendum");
  const versions = doc?.kind === "doc" ? (doc.versions ?? []) : [];
  expect(versions.map((v) => v.name)).toEqual(["v1", "v2", "v3"]);
  for (const v of versions)
    expect(v.text, v.name).toContain("El Arrendatario pagará una renta");
});

import { expect, it } from "vitest";
import type { Document, Task } from "../../contracts";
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

it("opens no conversation on a question without an answer", () => {
  for (const item of sample().items)
    if (item.kind === "chat")
      for (const m of item.messages ?? [])
        expect(m.a || m.events?.length, item.id).toBeTruthy();
});

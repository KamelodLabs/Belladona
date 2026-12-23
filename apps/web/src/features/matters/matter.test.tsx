import { renderToStaticMarkup as html } from "react-dom/server";
import { expect, test } from "vitest";
import type {
  Chat,
  Client,
  Document,
  Event,
  Folder,
  Matter,
  Review,
  Share,
  Task,
} from "../../contracts";
import { canon } from "./fixtures";
import { clock } from "./model";
import { MatterHead, ShareContent, Summary } from "./matter";
import { Activity, AgendaList, DocumentsTable, WorkList } from "./tabs";

const all = canon();
const of = <T,>(kind: string, matter?: string) =>
  all.filter(
    (d) =>
      d.kind === kind && (!matter || ("matter" in d && d.matter === matter)),
  ) as T[];
const byId = (id: string) => all.find((d) => d.id === id) as Matter;
const plaza = byId("plaza");
const client = of<Client>("client")[0];
const today = "2027-01-12";
const nothing = () => {};
const head = (m: Matter, readOnly = false) =>
  html(
    <MatterHead
      matter={m}
      client={client}
      requests={1}
      tab="summary"
      readOnly={readOnly}
      onStage={nothing}
      onShare={nothing}
      onAsk={nothing}
      onEdit={nothing}
      onArchive={nothing}
    />,
  );

test("the header follows the type of the matter", () => {
  const lease = head(plaza);
  expect(lease).toContain("Mercantil · México · CDMX");
  expect(lease).toContain("Exp. 2026-0148");
  expect(lease).toContain("Contraparte: Inmobiliaria Reforma 222");
  expect(lease).toContain("1 solicitud abierta");
  expect(lease).toContain("Revisión contractual");
  const arbitration = head(byId("nordhaven"));
  expect(arbitration).toContain("Acta de misión");
  expect(arbitration).not.toContain("Exp. Arbitraje");
});

test("a reader may ask but not share, edit or change the stage", () => {
  const out = head(plaza, true);
  expect(out).toContain("<span>Preguntar<span");
  expect(out).not.toContain("Compartir");
  expect(out).not.toContain("solicitud abierta");
  expect(out).not.toContain('<button type="button" class="ui-stage"');
  const summary = html(
    <Summary
      matter={plaza}
      client={client}
      steps={plaza.next!}
      work={[]}
      today={today}
      readOnly
      reader="Diego Ibarra"
      onStep={nothing}
      onWork={nothing}
      onAllWork={nothing}
      onSource={nothing}
      onEditFacts={nothing}
    />,
  );
  expect(summary).not.toContain("Confirmar</button>");
  expect(summary).toContain(
    "Diego Ibarra tiene acceso de Lector a este expediente.",
  );
});

test("the summary puts what waits first, with the matter's own data", () => {
  const work = [...of<Chat>("chat", "plaza"), ...of<Review>("review", "plaza")];
  const out = html(
    <Summary
      matter={plaza}
      client={client}
      steps={plaza.next!}
      work={work}
      today={today}
      readOnly={false}
      onStep={nothing}
      onWork={nothing}
      onAllWork={nothing}
      onSource={nothing}
      onEditFacts={nothing}
    />,
  );
  expect(out).toContain("5 pendientes");
  expect(out).toContain("15 ene · en 3 días");
  expect(out).toContain("1 oct 2027 · en 262 días");
  expect(out).toContain("Sin fecha");
  expect(out).toContain("MXN · peso mexicano");
  expect(out).toContain("12 verificadas");
  expect(out).toContain("hasta 14 mar 2029");
});

test("sharing says what the client will and will not see", () => {
  const out = html(
    <ShareContent
      matter={plaza}
      shares={of<Share>("share", "plaza")}
      docs={of<Document>("doc", "plaza")}
      today={today}
      onAccess={nothing}
      onNew={nothing}
    />,
  );
  expect(out).toContain("Rodrigo Mendoza verá");
  expect(out).toContain("Las copias publicadas: Addendum 2026 (v3)");
  expect(out).toContain(
    "Addendum 2026 tiene 3 notas internas en v4. No salen: solo se entrega la copia publicada v3.",
  );
  expect(out).toContain("Expirada");
});

test("documents are grouped by folder with their review state", () => {
  const out = html(
    <DocumentsTable
      folders={of<Folder>("folder", "plaza")}
      docs={of<Document>("doc", "plaza")}
      selected={["addendum"]}
      onSelected={nothing}
      onOpen={nothing}
      onDrop={nothing}
      readOnly={false}
    />,
  );
  expect(out).toContain("6 archivos en 3 carpetas");
  expect(out).toContain("Sin texto");
  expect(out).toContain("v4");
  // Frame MUXd0: one selected row leaves the header box empty.
  expect(out).not.toContain("data-mixed");
});

test("work lists conversations and reviews with their counters", () => {
  const out = html(
    <WorkList
      work={[...of<Chat>("chat", "plaza"), ...of<Review>("review", "plaza")]}
      today={today}
      onOpen={nothing}
    />,
  );
  expect(out).toContain("Revisión · 2 documentos × 7 criterios");
  expect(out).toContain("Conversación · 6 mensajes · 4 citas");
  expect(out).toContain("1 problema");
});

test("the agenda groups by urgency and marks what nobody confirmed", () => {
  const out = html(
    <AgendaList
      tasks={of<Task>("task", "plaza").filter((t) => t.id.startsWith("t-"))}
      today={today}
      readOnly={false}
      onOpen={nothing}
      onDone={nothing}
    />,
  );
  expect(out).toMatch(/Vencidos<\/span> <small>1</);
  expect(out).toMatch(/Esta semana<\/span> <small>3</);
  expect(out).toMatch(/Próximos<\/span> <small>4</);
  expect(out).toContain("Sin confirmar");
});

test("activity reads as who did what, by day", () => {
  const out = html(
    <Activity events={of<Event>("event", "plaza")} today={today} />,
  );
  expect(out).toContain("Hoy · 12 ene 2027");
  expect(out).toContain("Ayer · 11 ene 2027");
  expect(out).toContain("<b>El agente</b> sugirió 2 cambios en");
});

test("a deadline of the next two weeks is marked; other steps are not", () => {
  const out = html(
    <Summary
      matter={plaza}
      client={client}
      steps={[
        { kind: "deadline", title: "A", detail: "", due: "2027-01-22" },
        { kind: "review", title: "B", detail: "", due: "2027-01-14" },
      ]}
      work={[]}
      today={today}
      readOnly={false}
      onStep={nothing}
      onWork={nothing}
      onAllWork={nothing}
      onSource={nothing}
      onEditFacts={nothing}
    />,
  );
  expect(out.match(/data-tone="review"/g)).toHaveLength(1);
  expect(out).toContain('data-tone="review">22 ene');
});

test("hours are written with two digits", () => {
  expect(clock(new Date("2027-01-12T09:40:00").getTime())).toBe("09:40");
});

test("the summary names a problem alone; the work list counts everything", () => {
  const work = [
    { ...of<Chat>("chat", "plaza")[0]!, counts: { problem: 1, review: 2 } },
  ];
  const props = {
    matter: plaza,
    steps: [],
    work,
    today,
    readOnly: false,
    onStep: nothing,
    onWork: nothing,
    onAllWork: nothing,
    onSource: nothing,
    onEditFacts: nothing,
  };
  expect(html(<Summary {...props} />)).not.toContain("por revisar");
  expect(
    html(<WorkList work={work} today={today} onOpen={nothing} />),
  ).toContain("2 por revisar");
});

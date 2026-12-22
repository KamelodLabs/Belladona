import { defaultPaper } from "./paper";
import { renderToStaticMarkup } from "react-dom/server";
import { test, expect } from "vitest";
import { Overview } from "./index";
import {
  seed,
  caseCopy,
  row,
  publish,
  snapshot,
  linkStatus,
  evaluate,
  extract,
  day,
} from "./model";
import { answer } from "./assistant";
import { word } from "./files";
import { unzipSync, strFromU8 } from "fflate";
test("bootstrap does not disclose another case while opening a link", () => {
  const html = renderToStaticMarkup(<Overview />);
  expect(html).toContain("Galeeuz");
  expect(html).not.toContain("Constructora");
});
test("published snapshots exclude internal records, notes and other matters", () => {
  const d = row("doc", "Visible", {
    matter: "1",
    text: "Contenido",
    paper: {
      ...defaultPaper,
      header: "Encabezado interno",
      footer: "Pie interno",
    },
    notes: [{ from: 0, to: 1, quote: "a", body: "Confidencial" }],
  });
  d.versions = [snapshot(d, "Autor interno")];
  const other = row("doc", "Otro", { matter: "2" });
  const share = row("share", "Entrega", { matter: "1", ids: [d.id, other.id] });
  const copy = publish([d, other], share);
  d.text = "Posterior";
  expect(copy).toHaveLength(1);
  expect(copy[0].text).toBe("Contenido");
  expect(copy[0].notes).toBeUndefined();
  expect(copy[0].paper).toBeUndefined();
  expect(copy[0].versions).toBeUndefined();
  expect(JSON.stringify(copy)).not.toMatch(
    /Encabezado interno|Pie interno|Autor interno/,
  );
});
test("links expire at the end of the local calendar day", () => {
  const d = row("share", "Prueba", { expires: day() });
  expect(linkStatus(d)).toBe("Activo");
  expect(linkStatus({ ...d, expires: day(-1) })).toBe("Caducado");
  expect(linkStatus({ ...d, status: "Revocado" })).toBe("Revocado");
  expect(linkStatus()).toBe("Inválido");
});
test("contract terms and court deadlines have distinct sources", () => {
  const { items } = seed(),
    m = items.find((d) => d.id === "exp0"),
    doc = items.find((d) => d.id === "doc0")!;
  const tasks = items.filter((d) => d.kind === "task");
  expect(answer("¿Qué vence mañana?", [doc], tasks, m).source).toBe(
    tasks[0].id,
  );
  expect(answer("¿Hay renovación?", [doc], tasks, m).quote).toContain(
    "30 días",
  );
  expect(answer("Contrato", [], []).source).toBeUndefined();
});
test("review flags evidence and absence separately", () => {
  const rule = "Penalización | 5 % | 10 %";
  expect(evaluate(rule, extract("Penalización del 12 %", rule))).toBe(
    "Inaceptable",
  );
  expect(evaluate(rule, extract("Falta la cláusula", rule))).toBe("Ausente");
});
test("word export escapes XML", async () => {
  const file = word(row("doc", "A", { text: "A & B <Contrato>" }));
  const xml = strFromU8(
    unzipSync(new Uint8Array(await file.arrayBuffer()))["word/document.xml"],
  );
  expect(xml).toContain("A &amp; B &lt;Contrato&gt;");
});

test("la consulta usa la cláusula correcta incluso con flexión verbal", () => {
  const docs = seed().items.filter(
    (d) => d.kind === "doc" && d.matter === "exp0",
  );
  expect(answer("¿Cómo se renueva el contrato?", docs, []).quote).toContain(
    "30 días",
  );
  expect(answer("¿Hay fideicomiso?", docs, []).source).toBeUndefined();
});

test("copiar al crear expediente excluye notas, historial y referencias del asunto anterior", () => {
  const d = Object.assign(
    row("doc", "Contrato", {
      matter: "anterior",
      text: "Contenido",
      parent: "carpeta",
      file: "original",
      notes: [{ quote: "a", body: "Privado", from: 0, to: 1 }],
    }),
    // A field older payloads may carry and the contract no longer declares.
    { refs: ["interno"] },
  );
  d.versions = [snapshot(d, "Interno")];
  const copy = caseCopy(d, "nuevo");
  expect(copy.id).not.toBe(d.id);
  expect(copy).toMatchObject({
    text: d.text,
    matter: "nuevo",
    file: "original",
  });
  expect(JSON.stringify(copy)).not.toMatch(
    /anterior|carpeta|interno|Privado|versions/i,
  );
});

import { getSchema } from "@tiptap/core";
import { EditorState } from "@tiptap/pm/state";
import { acceptInto, changes, decideChange } from "./tracked";
import { extensions } from "../overview/extensions";
import { blockedReason, foreign, unrecorded } from "./tracked";
import { Fragment, Slice } from "@tiptap/pm/model";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { word } from "../overview/files";
import { resolve, tracks } from "./tracked";

const mark = (type: string) => ({
  type,
  attrs: { author: "Ana & <Co>", at: Date.UTC(2027, 0, 12, 10) },
});
const json = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Renta de " },
        { type: "text", text: "un mes", marks: [mark("deletion")] },
        { type: "text", text: "dos meses", marks: [mark("insertion")] },
      ],
    },
  ],
};
const text = (d: ReturnType<typeof resolve>) =>
  d.content![0].content!.map((n) => n.text).join("");

describe("tracked changes", () => {
  it("accepting keeps the insertion and drops the deletion", () => {
    const out = resolve(json, "accept");
    expect(text(out)).toBe("Renta de dos meses");
    expect(tracks(out)).toBe(false);
  });
  it("rejecting keeps the text as it was", () => {
    expect(text(resolve(json, "reject"))).toBe("Renta de un mes");
  });
  it("stays tracked in Word, with the author escaped", async () => {
    const blob = word({ name: "Redline", json } as never);
    const xml = strFromU8(
      unzipSync(new Uint8Array(await blob.arrayBuffer()))["word/document.xml"],
    );
    expect(xml).toContain(
      '<w:del w:id="1" w:author="Ana &amp; &lt;Co&gt;" w:date="2027-01-12T10:00:00.000Z"><w:r><w:rPr></w:rPr><w:delText xml:space="preserve">un mes</w:delText></w:r></w:del>',
    );
    expect(xml).toMatch(/<w:ins w:id="2"[^>]*><w:r>.*dos meses/);
  });
});

describe("edits made while tracking", () => {
  const schema = getSchema(extensions);
  const plainText = (value: string, type?: string) => ({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: value,
            ...(type && { marks: [{ type, attrs: { author: "a", at: 1 } }] }),
          },
        ],
      },
    ],
  });
  it("are accounted for only when the marks explain the whole difference", () => {
    const base = plainText("Hola");
    const marked = plainText("Hola");
    marked.content[0]!.content.push(
      plainText(" mundo", "insertion").content[0]!.content[0]!,
    );
    expect(unrecorded(schema, marked, base)).toBe(false);
    expect(unrecorded(schema, plainText("Hola mundo"), base)).toBe(true);
    expect(unrecorded(schema, base, undefined)).toBe(true);
  });
});

describe("one change at a time", () => {
  const schema = getSchema(extensions);
  const run = (text: string, type?: string, who = "Ana") => ({
    type: "text",
    text,
    ...(type && { marks: [{ type, attrs: { author: who, at: 1 } }] }),
  });
  const state = EditorState.create({
    doc: schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            run("Renta de "),
            run("un mes", "deletion"),
            run("dos meses", "insertion"),
            run(" y "),
            run("fianza", "insertion", "Luis"),
          ],
        },
      ],
    }),
  });
  it("carries an accepted change into the original, keeping its styles", () => {
    const original = schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [run("Renta de un mes y ")],
        },
      ],
    });
    const [first, second] = changes(state.doc);
    const once = acceptInto(original, state.doc, first!);
    expect(once.textContent).toBe("Renta de dos meses y ");
    expect(once.firstChild!.type.name).toBe("heading");
    const after = state.apply(decideChange(state.tr, first!, "accept")).doc;
    const [left] = changes(after);
    expect(left!.added).toBe(second!.added);
    expect(acceptInto(once, after, left!).textContent).toBe(
      "Renta de dos meses y fianza",
    );
  });
  it("lists a replacement as one change, apart from another author's", () => {
    expect(
      changes(state.doc).map(({ author, removed, added }) => ({
        author,
        removed,
        added,
      })),
    ).toEqual([
      { author: "Ana", removed: "un mes", added: "dos meses" },
      { author: "Luis", removed: "", added: "fianza" },
    ]);
  });
  it("accepts or rejects that one and leaves the rest marked", () => {
    const [first] = changes(state.doc);
    const accepted = state.apply(decideChange(state.tr, first!, "accept")).doc;
    expect(accepted.textContent).toBe("Renta de dos meses y fianza");
    expect(changes(accepted)).toHaveLength(1);
    const rejected = state.apply(decideChange(state.tr, first!, "reject")).doc;
    expect(rejected.textContent).toBe("Renta de un mes y fianza");
    expect(changes(rejected)).toHaveLength(1);
  });
});

describe("why tracked text cannot leave yet", () => {
  const schema = getSchema(extensions);
  const doc = (text: string, type?: string) => ({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Hola " },
          {
            type: "text",
            text,
            ...(type && { marks: [mark(type)] }),
          },
        ],
      },
    ],
  });
  const base = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Hola " }] },
    ],
  };
  it("says nothing while every edit is marked", () => {
    expect(blockedReason(schema, doc("mundo", "insertion"), base)).toBe("");
  });
  it("names the remaining step when nothing is left to decide", () => {
    expect(blockedReason(schema, doc("mundo"), base)).toContain(
      "No quedan cambios marcados",
    );
  });
  it("explains unmarked edits beside marked ones, as after an undo", () => {
    const mixed = doc("mundo", "insertion");
    mixed.content[0]!.content[0]!.text = "Adiós ";
    expect(blockedReason(schema, mixed, base)).toContain("sin marca");
    expect(blockedReason(schema, mixed, base)).toContain("Aceptar todos");
  });
});

it("a pasted change never keeps its author: it is the paster's, now", () => {
  const schema = getSchema(extensions);
  const paste = (author: string, who?: { by: string; author: string }) => {
    const node = schema.nodeFromJSON({
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "x",
          marks: [
            {
              type: "insertion",
              attrs: { author, by: "boss", origin: "agent", at: 1 },
            },
          ],
        },
      ],
    });
    const out = foreign(new Slice(Fragment.from(node), 1, 1), who, 7);
    return out.content.firstChild!.firstChild!.marks[0]!.attrs;
  };
  const me = { by: "m2", author: "Ana" };
  for (const claim of ["Agente\u200b", "\uff21gente", "Mariana Solís"])
    expect(paste(claim, me)).toMatchObject({
      by: "m2",
      author: "Ana",
      origin: "",
      at: 7,
    });
  // Nobody known to be pasting: the change is nobody's.
  expect(paste("Agente")).toMatchObject({ by: "", author: "", origin: "" });
});

describe("a change that answers another's", () => {
  const schema = getSchema(extensions);
  const by = (type: string, origin: string) => ({
    type,
    attrs: { author: origin, origin },
  });
  // The counterparty turned 60 into 90; the agent proposes 60 again.
  const state = EditorState.create({
    schema,
    doc: schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Aviso de " },
            {
              type: "text",
              text: "sesenta ",
              marks: [by("deletion", "counterparty")],
            },
            {
              type: "text",
              text: "noventa ",
              marks: [by("insertion", "counterparty"), by("deletion", "agent")],
            },
            {
              type: "text",
              text: "sesenta ",
              marks: [by("insertion", "agent")],
            },
            { type: "text", text: "días" },
          ],
        },
      ],
    }),
  });
  const original = schema.nodeFromJSON(
    resolve(state.doc.toJSON(), "reject") as never,
  );
  const [theirs, ours] = changes(state.doc);
  const after = (c: typeof theirs, decision: "accept" | "reject") => {
    const next = state.apply(decideChange(state.tr, c!, decision)).doc;
    return [next.textContent, changes(next).map((x) => x.origin)];
  };

  it("lists both, each with its own words", () => {
    expect(
      changes(state.doc).map((c) => [c.origin, c.removed, c.added]),
    ).toEqual([
      ["counterparty", "sesenta ", "noventa "],
      ["agent", "noventa ", "sesenta "],
    ]);
    expect(original.textContent).toBe("Aviso de sesenta días");
  });
  it("leaves the answer pending when the proposal is accepted", () => {
    expect(after(theirs, "accept")).toEqual([
      "Aviso de noventa sesenta días",
      ["agent"],
    ]);
    expect(acceptInto(original, state.doc, theirs!).textContent).toBe(
      "Aviso de noventa días",
    );
  });
  it("drops the answer with the proposal it answers", () => {
    expect(after(theirs, "reject")).toEqual(["Aviso de sesenta días", []]);
  });
  it("settles the proposal when the answer is accepted", () => {
    expect(after(ours, "accept")).toEqual(["Aviso de sesenta días", []]);
    expect(acceptInto(original, state.doc, ours!).textContent).toBe(
      "Aviso de sesenta días",
    );
  });
  it("keeps the proposal when the answer is rejected", () => {
    expect(after(ours, "reject")).toEqual([
      "Aviso de sesenta noventa días",
      ["counterparty"],
    ]);
  });
  it("is nested in Word as an insertion that was struck", async () => {
    const blob = word({ name: "a", json: state.doc.toJSON() } as never);
    const xml = strFromU8(
      unzipSync(new Uint8Array(await blob.arrayBuffer()))["word/document.xml"]!,
    );
    expect(xml).toMatch(/<w:ins [^>]*><w:del [^>]*><w:r>.*?noventa/);
  });
});

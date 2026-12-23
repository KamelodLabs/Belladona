import { seesInternal } from "./model";
import { byline, stamp } from "../editor/tracked";
import { paragraphStyle, textStyle } from "./typography";
import { withClauseHeadings } from "./clauses";
import { dimensions, outputPaper } from "./paper";
import { zipSync, strToU8, unzipSync, strFromU8 } from "fflate";
import type { JSONContent } from "@tiptap/core";
import { row, snapshot, type Item, derived } from "./model";
import { pendingFields } from "./legal-fields";
import { repository } from "./repository";
import {
  acceptsDelivery,
  currentWorkspace,
  download,
  save,
  toast,
} from "./store";

export const original = (id: string) => repository.files.get(id);
export function plain(text: string): JSONContent {
  return withClauseHeadings({
    type: "doc",
    content: text.split("\n").map((t, i) => ({
      type: i ? "paragraph" : "heading",
      attrs: i ? {} : { level: 1 },
      content: t ? [{ type: "text", text: t }] : [],
    })),
  });
}
// Stored documents may predate real clause headings; migrate on every read.
export const documentJson = (d: Pick<Item, "json" | "text" | "name">) =>
  withClauseHeadings(d.json || plain(d.text || d.name));
const xml = (t: string) =>
  t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const wordNS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
function wordStyle(marks: JSONContent["marks"] = []) {
  const { fontFamily, fontSize, color } = textStyle(
    marks.find((m) => m.type === "legalStyle")?.attrs,
  );
  const has = (type: string) => marks.some((m) => m.type === type);
  return [
    fontFamily
      ? `<w:rFonts w:ascii="${fontFamily}" w:hAnsi="${fontFamily}"/>`
      : "",
    has("bold") ? "<w:b/>" : "",
    has("italic") ? "<w:i/>" : "",
    has("strike") ? "<w:strike/>" : "",
    color ? `<w:color w:val="${color.slice(1)}"/>` : "",
    fontSize ? `<w:sz w:val="${parseInt(fontSize, 10) * 2}"/>` : "",
    has("highlight") ? '<w:highlight w:val="yellow"/>' : "",
    has("underline") ? '<w:u w:val="single"/>' : "",
    has("superscript")
      ? '<w:vertAlign w:val="superscript"/>'
      : has("subscript")
        ? '<w:vertAlign w:val="subscript"/>'
        : "",
  ].join("");
}
/** A tracked run stays tracked in Word, with its author and time. */
function trackedRun(n: JSONContent, run: string, next: () => number) {
  const mark = n.marks?.find(
    (m) => m.type === "insertion" || m.type === "deletion",
  );
  if (!mark) return run;
  const tag = mark.type === "insertion" ? "w:ins" : "w:del";
  const author = xml(byline(mark.attrs?.author)).replaceAll('"', "&quot;");
  const date = stamp(mark.attrs?.at).toISOString();
  if (tag === "w:del")
    run = run.replace("<w:t ", "<w:delText ").replace("</w:t>", "</w:delText>");
  return `<${tag} w:id="${next()}" w:author="${author}" w:date="${date}">${run}</${tag}>`;
}
let changeId = 0;
const nextChange = () => ++changeId;
function toWord(n: JSONContent, quote = false): string {
  if (n.type === "templateVariable")
    return toWord({ type: "text", text: n.attrs?.label, marks: n.marks });
  if (n.attrs?.label && n.type !== "mention")
    return "<w:r><w:t>" + xml(String(n.attrs.label)) + "</w:t></w:r>";
  if (n.type === "orderedList" || n.type === "bulletList")
    return (n.content || [])
      .map((child, i) =>
        toWord({
          ...child,
          content: child.content?.map((c, j) =>
            j
              ? c
              : {
                  ...c,
                  content: [
                    {
                      type: "text",
                      text: n.type === "orderedList" ? i + 1 + ". " : "• ",
                    },
                    ...(c.content || []),
                  ],
                },
          ),
        }),
      )
      .join("");
  const children = (n.content || [])
    .map((c) => toWord(c, quote || n.type === "blockquote"))
    .join("");
  if (n.type === "text" || n.type === "mention" || n.type === "inlineMath") {
    const marks = wordStyle(n.marks);
    return trackedRun(
      n,
      "<w:r><w:rPr>" +
        marks +
        '</w:rPr><w:t xml:space="preserve">' +
        xml(n.text || n.attrs?.latex || n.attrs?.label || "") +
        "</w:t></w:r>",
      nextChange,
    );
  }
  if (n.type === "hardBreak") return "<w:r><w:br/></w:r>";
  if (n.type === "pageBreak")
    return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  if (n.type === "table")
    return "<w:tbl><w:tblPr/><w:tblGrid/>" + children + "</w:tbl>";
  if (n.type === "tableRow") return "<w:tr>" + children + "</w:tr>";
  if (n.type === "tableCell") return "<w:tc>" + children + "</w:tc>";
  if (["heading", "paragraph", "codeBlock"].includes(n.type || "")) {
    const { textAlign, lineHeight, marginLeft } = paragraphStyle(n.attrs);
    const indent =
      (marginLeft ? parseInt(marginLeft, 10) * 240 : 0) + (quote ? 360 : 0);
    const heading =
      n.type === "heading"
        ? ([1, 2, 3, 4, 5, 6].find((i) => i === n.attrs?.level) ?? 1)
        : 0;
    const properties = [
      heading ? `<w:pStyle w:val="Heading${heading}"/>` : "",
      lineHeight
        ? `<w:spacing w:line="${Math.round(Number(lineHeight) * 240)}" w:lineRule="auto"/>`
        : "",
      indent ? `<w:ind w:left="${indent}"/>` : "",
      textAlign
        ? `<w:jc w:val="${textAlign === "justify" ? "both" : textAlign}"/>`
        : "",
      heading ? `<w:outlineLvl w:val="${heading - 1}"/>` : "",
    ].join("");
    return (
      "<w:p>" +
      (properties ? "<w:pPr>" + properties + "</w:pPr>" : "") +
      children +
      "</w:p>"
    );
  }
  return children;
}
// Named styles make Word list clause titles in its navigation pane.
const headingStyles =
  `<w:styles xmlns:w="${wordNS}"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>` +
  [
    [1, 32],
    [2, 26],
    [3, 24],
    [4, 22],
    [5, 22],
    [6, 22],
  ]
    .map(
      ([n, size]) =>
        `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${n === 1 ? 360 : 280}" w:after="120"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`,
    )
    .join("") +
  "</w:styles>";
const relationNS =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageNS =
  "http://schemas.openxmlformats.org/package/2006/relationships";
const wordMime =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.";
const twips = (mm: number) => Math.round((mm * 1440) / 25.4);

export function word(d: Item) {
  changeId = 0;
  const p = outputPaper(d.paper);
  const { width, height } = dimensions(p);
  const files: Record<string, Uint8Array> = {};
  let overrides = `<Override PartName="/word/styles.xml" ContentType="${wordMime}styles+xml"/>`,
    relations = `<Relationship Id="rIdstyles" Type="${relationNS}/styles" Target="styles.xml"/>`,
    references = "";
  files["word/styles.xml"] = strToU8(headingStyles);
  function addPart(name: "header" | "footer", body: string) {
    const tag = name === "header" ? "hdr" : "ftr";
    const path = name + "1.xml",
      id = "rId" + name;
    files["word/" + path] = strToU8(
      `<w:${tag} xmlns:w="${wordNS}">${body}</w:${tag}>`,
    );
    overrides += `<Override PartName="/word/${path}" ContentType="${wordMime}${name}+xml"/>`;
    relations += `<Relationship Id="${id}" Type="${relationNS}/${name}" Target="${path}"/>`;
    references += `<w:${name}Reference w:type="default" r:id="${id}"/>`;
  }
  function paragraph(align: string, body: string) {
    return `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="${align}"/></w:pPr>${body}</w:p>`;
  }
  const text = (s: string) =>
    `<w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${xml(s)}</w:t></w:r>`;
  if (p.header) addPart("header", paragraph("left", text(p.header)));
  const footer = p.footer
    ? paragraph(p.numbering === "left" ? "right" : "left", text(p.footer))
    : "";
  const number =
    p.numbering === "none"
      ? ""
      : paragraph(
          p.numbering,
          '<w:fldSimple w:instr="PAGE">' + text("1") + "</w:fldSimple>",
        );
  if (footer || number) addPart("footer", footer + number);
  files["word/_rels/document.xml.rels"] = strToU8(
    `<Relationships xmlns="${packageNS}">${relations}</Relationships>`,
  );
  const orientation = p.landscape ? "landscape" : "portrait";
  const section = `<w:sectPr>${references}
    <w:pgSz w:w="${twips(width)}" w:h="${twips(height)}" w:orient="${orientation}"/>
    <w:pgMar w:top="${twips(p.top)}" w:right="${twips(p.right)}" w:bottom="${twips(p.bottom)}" w:left="${twips(p.left)}" w:header="${twips(p.top / 3)}" w:footer="${twips(p.bottom / 3)}" w:gutter="0"/>
  </w:sectPr>`;
  const bytes = zipSync({
    ...files,
    "[Content_Types].xml":
      strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/word/document.xml" ContentType="${wordMime}document.main+xml"/>${overrides}</Types>`),
    "_rels/.rels": strToU8(
      `<Relationships xmlns="${packageNS}"><Relationship Id="rId1" Type="${relationNS}/officeDocument" Target="word/document.xml"/></Relationships>`,
    ),
    "word/document.xml": strToU8(
      `<w:document xmlns:w="${wordNS}" xmlns:r="${relationNS}"><w:body>${toWord(documentJson(d))}${section}</w:body></w:document>`,
    ),
  });
  return new Blob([new Uint8Array(bytes)], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}
export function readWord(bytes: Uint8Array) {
  const doc = unzipSync(bytes, {
    filter: (f) => f.name === "word/document.xml" && f.originalSize < 6000000,
  })["word/document.xml"];
  if (!doc) throw Error("DOCX inválido o demasiado grande");
  const src = new DOMParser().parseFromString(
    strFromU8(doc),
    "application/xml",
  );
  const body = src.getElementsByTagNameNS("*", "body")[0];
  if (!body) throw Error("Documento no reconocido");
  function parse(el: Element): JSONContent[] {
    const name = el.localName;
    if (["del", "sectPr", "pPr", "rPr", "drawing"].includes(name)) return [];
    if (name === "t" && el.textContent) {
      const run = el.parentElement;
      const marks = ["b", "i", "u", "strike"].flatMap((m, i) =>
        run?.getElementsByTagNameNS("*", m).length
          ? [{ type: ["bold", "italic", "underline", "strike"][i] }]
          : [],
      );
      return [{ type: "text", text: el.textContent, marks }];
    }
    if (name === "br") return [{ type: "hardBreak" }];
    const content = Array.from(el.children).flatMap(parse);
    const level = el
      .getElementsByTagNameNS("*", "pStyle")[0]
      ?.getAttributeNS(wordNS, "val")
      ?.match(/heading([1-6])/i);
    const type = (
      {
        p: level ? "heading" : "paragraph",
        tbl: "table",
        tr: "tableRow",
        tc: "tableCell",
      } as Record<string, string>
    )[name];
    return type
      ? [{ type, content, attrs: level ? { level: Number(level[1]) } : {} }]
      : content;
  }
  const text = Array.from(body.getElementsByTagNameNS("*", "p"))
    .map((el) =>
      Array.from(el.getElementsByTagNameNS("*", "t"))
        .map((t) => t.textContent)
        .join(""),
    )
    .join("\n");
  return {
    text,
    json: withClauseHeadings({ type: "doc", content: parse(body) }),
  };
}
function targetName(name: string, matter?: string, parent?: string) {
  const db = currentWorkspace();
  if (db.prefs.role === "Lector" || !seesInternal(db.prefs))
    throw Error("Tu perfil es de solo lectura");
  const items = db.items.filter((d) => !d.trash);
  if (matter && !items.some((d) => d.kind === "case" && d.id === matter))
    throw Error("El expediente ya no está disponible");
  if (
    parent &&
    !items.some(
      (d) =>
        d.kind === "folder" &&
        d.id === parent &&
        (!d.matter || d.matter === matter),
    )
  )
    throw Error("Elige una carpeta disponible del mismo expediente");
  const key = (v: string) =>
    v.trim().normalize("NFC").toLocaleLowerCase("es-MX");
  const names = new Set(
    items
      .filter(
        (d) =>
          d.kind === "doc" &&
          (d.parent || "") === (parent || "") &&
          (parent || (d.matter || "") === (matter || "")),
      )
      .map((d) => key(d.name)),
  );
  const dot = name.lastIndexOf(".");
  let next = name;
  for (let i = 2; names.has(key(next)); i++)
    next = name.slice(0, dot) + " (" + i + ")" + name.slice(dot);
  return next;
}

async function extractFile(f: File) {
  if (f.size > 20000000) throw Error("Máximo 20 MB por archivo");
  if (!/\.(pdf|docx|txt|md|png|jpe?g)$/i.test(f.name))
    throw Error(
      "Formato no admitido. Usa PDF, DOCX, TXT, Markdown, PNG o JPEG",
    );
  if (/\.(txt|md)$/i.test(f.name)) {
    let text: string;
    try {
      text = await f.text();
      // Distinguish literal replacement characters from invalid UTF-8.
      if (text.includes("\uFFFD"))
        new TextDecoder("utf-8", { fatal: true }).decode(await f.arrayBuffer());
    } catch {
      throw Error("Guarda el texto en UTF-8 y vuelve a intentarlo");
    }
    if (text.includes("\0")) throw Error("El contenido no es texto legible");
    return { text, ...(!text.trim() ? { format: "Archivo sin texto" } : {}) };
  }
  if (/\.pdf$/i.test(f.name)) return (await import("./pdf")).readPDF(f);
  if (/\.docx$/i.test(f.name)) {
    try {
      return readWord(new Uint8Array(await f.arrayBuffer()));
    } catch {
      throw Error("DOCX dañado o demasiado grande. Vuelve a guardarlo en Word");
    }
  }
  const signature = new Uint8Array(await f.slice(0, 8).arrayBuffer());
  const prefix = /\.png$/i.test(f.name)
    ? [137, 80, 78, 71, 13, 10, 26, 10]
    : [255, 216, 255];
  if (!prefix.every((b, i) => signature[i] === b))
    throw Error("La imagen no coincide con su extensión");
  try {
    const bitmap = await createImageBitmap(f);
    bitmap.close();
  } catch {
    throw Error("No se pudo leer la imagen");
  }
  return { text: "", format: "Imagen sin OCR" };
}
export async function importFiles(
  files: File[],
  matter?: string,
  parent?: string,
  delivery?: { share: Item; staged: Item[] },
  /** Takes the errors instead of the toast. */
  report?: (message: string) => void,
) {
  const ids: string[] = [];
  const errors: string[] = [];
  for (const f of files) {
    try {
      if (!delivery) targetName(f.name, matter, parent);
      const data = await extractFile(f);
      if (data.text.length > 300000)
        throw Error("El texto supera los 300 000 caracteres de la demo");
      const d = row(delivery ? "delivery" : "doc", f.name, {
        ...data,
        matter,
        parent,
        size: f.size,
        status: delivery ? "Por revisar" : "Original",
      });
      d.file = d.id;
      if (delivery && !acceptsDelivery(delivery.share)) break;
      await repository.files.put(d.id, f);
      if (delivery) delivery.staged.push(d);
      else {
        // The folder, role or sibling names can change while IndexedDB writes.
        try {
          d.name = targetName(f.name, matter, parent);
        } catch (error) {
          await discardUploads([d]);
          throw error;
        }
        save(
          d,
          d.name === f.name
            ? "Archivo incorporado"
            : "Se conservó el original. Nueva copia: " + d.name,
        );
      }
      ids.push(d.id);
    } catch (e) {
      errors.push(
        f.name +
          " · " +
          (e instanceof Error ? e.message : "No se pudo importar"),
      );
    }
  }
  if (errors.length && report) report(errors.join(" · "));
  else if (errors.length)
    toast(
      errors.slice(0, 4).join(" · ") +
        (errors.length > 4 ? " · " + (errors.length - 4) + " errores más" : ""),
    );
  return ids;
}
/** Reads a file as the next version of a document; the old one is kept. */
export async function addVersion(id: string, f: File) {
  const db = currentWorkspace();
  const d = db.items.find((i) => i.id === id);
  if (db.prefs.role === "Lector" || !seesInternal(db.prefs))
    throw Error("Tu perfil es de solo lectura");
  if (d?.kind !== "doc" || d.trash)
    throw Error("El documento ya no está disponible");
  const data = await extractFile(f);
  const file = crypto.randomUUID();
  await repository.files.put(file, f);
  save(
    {
      ...d,
      ...data,
      json: undefined,
      // The second language translated the text that is being replaced.
      parallel: undefined,
      ...derived,
      size: f.size,
      file,
      owner: db.prefs.name,
      origin: "Subida por " + db.prefs.name,
      versions: [
        ...(d.versions ?? []),
        {
          ...snapshot(d, d.owner ?? db.prefs.name),
          origin: d.origin,
          at: d.at,
        },
      ],
    },
    "Versión incorporada",
    true,
  );
}
// Only newly allocated, uncommitted upload IDs are eligible for rollback.
export const discardUploads = (staged: Item[]) =>
  repository.files.remove(staged.map((file) => file.id));
export async function downloadOriginal(d: Pick<Item, "name" | "file">) {
  if (!d.file) return;
  try {
    download(d.name, await original(d.file));
  } catch {
    toast("Original no disponible");
  }
}
export async function getFile(d: Item, raw = false) {
  if (!raw && pendingFields(d))
    return toast(
      "Completa los campos pendientes en Estudio antes de descargar.",
    );
  if (d.file && (raw || !d.json)) return downloadOriginal(d);
  download(d.name.replace(/\.docx$/i, "") + ".docx", word(d));
}
export function csv(name: string, rows: string[][]) {
  const encode = (s: string) =>
    '"' + (/^[=+@\-\t\r]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  download(
    name + ".csv",
    "\uFEFF" + rows.map((a) => a.map(encode).join(",")).join("\r\n"),
  );
}

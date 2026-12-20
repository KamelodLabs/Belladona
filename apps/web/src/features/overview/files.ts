import { zipSync, strToU8, unzipSync, strFromU8 } from "fflate";
import type { JSONContent } from "@tiptap/core";
import { row, type Item } from "./model";
import { pendingFields } from "./legal-fields";
import { acceptsDelivery, download, save, toast } from "./store";

function fileStore() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("galeeuz-originals", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function original(id: string, value?: File) {
  const db = await fileStore();
  return new Promise<File>((resolve, reject) => {
    const tx = db.transaction("files", value ? "readwrite" : "readonly");
    const store = tx.objectStore("files");
    const r = value ? store.put(value, id) : store.get(id);
    tx.oncomplete = () => {
      db.close();
      if (!r.result) reject(Error("No se encontró el original"));
      else resolve(value || (r.result as File));
    };
    tx.onabort = () => reject(tx.error);
  });
}
export function plain(text: string): JSONContent {
  return {
    type: "doc",
    content: text.split("\n").map((t, i) => ({
      type: i ? "paragraph" : "heading",
      attrs: i ? {} : { level: 1 },
      content: t ? [{ type: "text", text: t }] : [],
    })),
  };
}
const xml = (t: string) =>
  t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const wordNS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
function toWord(n: JSONContent): string {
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
  const children = (n.content || []).map(toWord).join("");
  if (n.type === "text" || n.type === "mention" || n.type === "inlineMath") {
    const marks = (n.marks || [])
      .map(
        (m) =>
          ({
            bold: "<w:b/>",
            italic: "<w:i/>",
            strike: "<w:strike/>",
            underline: '<w:u w:val="single"/>',
          })[m.type] || "",
      )
      .join("");
    return (
      "<w:r><w:rPr>" +
      marks +
      '</w:rPr><w:t xml:space="preserve">' +
      xml(n.text || n.attrs?.latex || n.attrs?.label || "") +
      "</w:t></w:r>"
    );
  }
  if (n.type === "hardBreak") return "<w:r><w:br/></w:r>";
  if (n.type === "pageBreak")
    return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  if (n.type === "table")
    return "<w:tbl><w:tblPr/><w:tblGrid/>" + children + "</w:tbl>";
  if (n.type === "tableRow") return "<w:tr>" + children + "</w:tr>";
  if (n.type === "tableCell") return "<w:tc>" + children + "</w:tc>";
  if (["heading", "paragraph", "codeBlock"].includes(n.type || ""))
    return (
      "<w:p>" +
      (n.type === "heading"
        ? '<w:pPr><w:pStyle w:val="Heading' +
          Number(n.attrs?.level || 1) +
          '"/></w:pPr>'
        : "") +
      children +
      "</w:p>"
    );
  return children;
}
export function word(d: Item) {
  const bytes = zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    "word/document.xml": strToU8(
      '<w:document xmlns:w="' +
        wordNS +
        '"><w:body>' +
        toWord(d.json || plain(d.text || d.name)) +
        "<w:sectPr/></w:body></w:document>",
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
  return { text, json: { type: "doc", content: parse(body) } };
}
export async function importFiles(
  files: File[],
  matter?: string,
  parent?: string,
  delivery?: Item,
) {
  const ids: string[] = [];
  for (const f of files) {
    try {
      if (f.size > 20000000 || !/\.(pdf|docx|txt|md|png|jpe?g)$/i.test(f.name))
        throw Error("Formato o tamaño no admitido");
      const data = /\.pdf$/i.test(f.name)
        ? await (await import("./pdf")).readPDF(f)
        : /\.docx$/i.test(f.name)
          ? readWord(new Uint8Array(await f.arrayBuffer()))
          : /\.(txt|md)$/i.test(f.name)
            ? { text: await f.text() }
            : { text: "" };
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
      if (delivery && !acceptsDelivery(delivery)) break;
      await original(d.id, f);
      if (delivery && !acceptsDelivery(delivery)) break;
      save(d, delivery ? "Archivo entregado" : "Archivo incorporado");
      ids.push(d.id);
    } catch (e) {
      toast(
        f.name +
          " · " +
          (e instanceof Error ? e.message : "No se pudo importar"),
      );
    }
  }
  return ids;
}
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

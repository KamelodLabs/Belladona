import { byline, stamp } from "../editor/tracked";
import { paragraphStyle, textStyle } from "./typography";
import { useState, useEffect, useRef, Fragment, type ReactNode } from "react";
import type { JSONContent } from "@tiptap/core";
import { Expand, Minus, Plus } from "lucide-react";
import type { Item } from "./model";
import { fieldFrom, formatField } from "./legal-fields";
import { downloadOriginal, original } from "./files";
import { Btn, Modal } from "./ui";

type Copy = Pick<Item, "name" | "text" | "json" | "file" | "format">;
export function isBinary(d: Copy) {
  return !!d.file && /\.(pdf|png|jpg|jpeg)$/i.test(d.name);
}

export function Viewer({ d }: { d: Copy }) {
  const [url, set] = useState<string>();
  useEffect(() => {
    let link = "",
      live = true;
    original(d.file!)
      .then((file) => {
        if (!live) return;
        // Never inherit a potentially active content type from a renamed upload.
        const type = /\.pdf$/i.test(d.name)
          ? "application/pdf"
          : /\.png$/i.test(d.name)
            ? "image/png"
            : "image/jpeg";
        link = URL.createObjectURL(file.slice(0, file.size, type));
        set(link);
      })
      .catch(() => {
        if (live) set("");
      });
    return () => {
      live = false;
      URL.revokeObjectURL(link);
    };
  }, [d.file, d.name]);
  if (url === undefined) return <p role="status">Abriendo archivo…</p>;
  if (!url) return <p>No se pudo abrir el archivo original.</p>;
  const pdf = /\.pdf$/i.test(d.name);
  return (
    <>
      {(!d.text?.trim() ||
        d.format === "PDF con texto parcial" ||
        d.format === "Primeras 120 páginas") && (
        <small>
          {d.format === "Primeras 120 páginas"
            ? "La extracción abarca solo las primeras 120 páginas. "
            : ""}
          {!d.text?.trim()
            ? "Sin texto disponible. "
            : "Puede faltar texto en algunas páginas. "}
          La demo no incluye OCR. Revisa el original antes de citar.
        </small>
      )}
      {pdf ? (
        <iframe className="viewer" src={url} title={d.name} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- Private object URLs must never go through an image server.
        <img className="viewer" src={url} alt={d.name} />
      )}
    </>
  );
}

// Render a passive subset. Never forward pasted HTML, URLs or arbitrary styles.
export function rich(node: JSONContent): ReactNode {
  const attrs = node.attrs || {};
  const children = node.content?.map((child, i) => (
    <Fragment key={i}>{rich(child)}</Fragment>
  ));
  let body: ReactNode =
    children ?? String(node.text ?? attrs.label ?? attrs.latex ?? "");
  switch (node.type) {
    case "heading": {
      const Title =
        (["h1", "h2", "h3", "h4", "h5", "h6"] as const)[
          Number(attrs.level || 1) - 1
        ] || "h2";
      return <Title style={paragraphStyle(attrs)}>{body}</Title>;
    }
    case "paragraph":
      return (
        <p style={paragraphStyle(attrs)}>
          {children?.length ? children : <br />}
        </p>
      );
    case "hardBreak":
      return <br />;
    case "horizontalRule":
      return <hr />;
    case "pageBreak":
      return <hr data-page="true" />;
    case "blockquote":
      return <blockquote>{body}</blockquote>;
    case "codeBlock":
      return <pre>{body}</pre>;
    case "bulletList":
      return <ul>{body}</ul>;
    case "orderedList":
      return <ol>{body}</ol>;
    case "listItem":
      return <li>{body}</li>;
    case "table":
      return (
        <table>
          <tbody>{body}</tbody>
        </table>
      );
    case "tableRow":
      return <tr>{body}</tr>;
    case "tableCell":
      return (
        <td
          colSpan={Number(attrs.colspan) || 1}
          rowSpan={Number(attrs.rowspan) || 1}
        >
          {body}
        </td>
      );
    case "image":
      return /^data:image\/(png|jpeg|webp);base64,/.test(attrs.src) ? (
        // eslint-disable-next-line @next/next/no-img-element -- Inline media is already embedded in the local document.
        <img
          alt={String(attrs.alt || "Imagen del documento")}
          src={attrs.src}
          style={
            Number(attrs.width) > 0
              ? { maxWidth: "min(100%, " + Number(attrs.width) + "px)" }
              : undefined
          }
        />
      ) : (
        <small>Imagen externa omitida</small>
      );
    case "templateVariable": {
      const field = fieldFrom(attrs);
      body = (
        <span data-reader-field={field.name}>
          {formatField(field) || "{{" + field.name + "}}"}
        </span>
      );
      break;
    }
    case "footnote":
      return <sup>{body}</sup>;
  }
  for (const mark of node.marks || []) {
    switch (mark.type) {
      case "insertion":
      case "deletion": {
        const Tag = mark.type === "insertion" ? "ins" : "del";
        const by = byline(mark.attrs?.author);
        const when = stamp(mark.attrs?.at);
        body = (
          <Tag
            data-author={by}
            dateTime={when.toISOString()}
            title={`${by} · ${when.toLocaleDateString("es-MX")}`}
          >
            {body}
          </Tag>
        );
        break;
      }
      case "legalStyle":
        body = <span style={textStyle(mark.attrs)}>{body}</span>;
        break;
      case "bold":
        body = <strong>{body}</strong>;
        break;
      case "italic":
        body = <em>{body}</em>;
        break;
      case "underline":
      case "link":
        body = <u>{body}</u>;
        break;
      case "strike":
        body = <s>{body}</s>;
        break;
      case "code":
        body = <code>{body}</code>;
        break;
      case "subscript":
        body = <sub>{body}</sub>;
        break;
      case "superscript":
        body = <sup>{body}</sup>;
        break;
      case "highlight":
        body = <mark>{body}</mark>;
        break;
    }
  }
  return body;
}

function PlainText({ text, quote }: { text: string; quote?: string }) {
  const hit = useRef<HTMLElement>(null);
  const at = quote ? text.indexOf(quote) : -1;
  useEffect(() => {
    if (hit.current) {
      const frame = requestAnimationFrame(() =>
        hit.current?.scrollIntoView({ block: "center" }),
      );
      return () => cancelAnimationFrame(frame);
    }
  }, [quote, text]);
  if (quote && at !== -1)
    return (
      <div className="pre">
        {text.slice(0, at)}
        <mark ref={hit}>{quote}</mark>
        {text.slice(at + quote.length)}
      </div>
    );
  return (
    <>
      {quote && <blockquote>{quote}</blockquote>}
      {text
        .split("\n")
        .map((line, i) =>
          i === 0 && line.length < 100 && line.trim() ? (
            <h1 key={i}>{line}</h1>
          ) : (
            <p key={i}>{line || <br />}</p>
          ),
        )}
    </>
  );
}

export function ReadButton({ doc, label }: { doc: Copy; label?: string }) {
  const [open, show] = useState(false);
  return (
    <>
      <Btn label={label || "Ampliar lectura"} onClick={() => show(true)}>
        <Expand />
        {label}
      </Btn>
      {open && (
        <Modal title={doc.name} drawer exit={() => show(false)}>
          <DocumentReader doc={doc} />
        </Modal>
      )}
    </>
  );
}

export function DocumentReader({
  doc,
  quote,
  expand = false,
  caption,
}: {
  doc: Copy;
  quote?: string;
  expand?: boolean;
  caption?: string;
}) {
  const [zoom, scale] = useState(100);
  const binary = isBinary(doc);
  return (
    <div className="reader">
      <div className="readerControls">
        {caption && <small>{caption}</small>}
        {binary ? (
          <Btn onClick={() => downloadOriginal(doc)}>Descargar original</Btn>
        ) : (
          <>
            <Btn
              label="Alejar"
              disabled={zoom <= 80}
              onClick={() => scale(zoom - 10)}
            >
              <Minus />
            </Btn>
            <Btn label="Restablecer tamaño" onClick={() => scale(100)}>
              {zoom}%
            </Btn>
            <Btn
              label="Acercar"
              disabled={zoom >= 180}
              onClick={() => scale(zoom + 10)}
            >
              <Plus />
            </Btn>
          </>
        )}
        {expand && <ReadButton doc={doc} />}
      </div>
      {binary ? (
        <Viewer key={doc.file} d={doc} />
      ) : (
        <article
          className="readerPaper"
          data-theme="light"
          style={{ fontSize: (17 * zoom) / 100 + "px" }}
        >
          {doc.json ? (
            rich(doc.json)
          ) : (
            <PlainText
              text={doc.text || "Sin texto disponible"}
              quote={quote}
            />
          )}
        </article>
      )}
    </div>
  );
}

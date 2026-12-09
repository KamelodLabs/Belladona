import { useState } from "react";
import styles from "./overview.module.css";

type Change = { before?: string; after?: string };

function compareParagraphs(before: string[], after: string[]): Change[] {
  const lengths = Array.from(
    { length: before.length + 1 },
    () => new Uint16Array(after.length + 1),
  );
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      lengths[i][j] =
        before[i] === after[j]
          ? lengths[i + 1][j + 1] + 1
          : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  const changes: Change[] = [];
  let removed: string[] = [];
  let added: string[] = [];
  function flush() {
    for (
      let index = 0;
      index < Math.max(removed.length, added.length);
      index++
    ) {
      changes.push({ before: removed[index], after: added[index] });
    }
    removed = [];
    added = [];
  }
  for (let i = 0, j = 0; i < before.length || j < after.length;) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      flush();
      i++;
      j++;
    } else if (
      i < before.length &&
      (j === after.length || lengths[i + 1][j] >= lengths[i][j + 1])
    ) {
      removed.push(before[i++]);
    } else {
      added.push(after[j++]);
    }
  }
  flush();
  return changes;
}

async function readDocx(file: File): Promise<string[]> {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  let end = view.byteLength - 22;
  const earliest = Math.max(0, end - 65535);
  while (end >= earliest && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < earliest) throw new Error("No se pudo abrir el DOCX.");
  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  for (let index = 0; index < count && offset + 46 <= end; index++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const nameLength = view.getUint16(offset + 28, true);
    const name = decoder.decode(
      buffer.slice(offset + 46, offset + 46 + nameLength),
    );
    if (name === "word/document.xml") {
      const method = view.getUint16(offset + 10, true);
      const size = view.getUint32(offset + 20, true);
      const limit = 2_000_000;
      const local = view.getUint32(offset + 42, true);
      if (
        local + 30 > end ||
        view.getUint32(local, true) !== 0x04034b50 ||
        view.getUint32(offset + 24, true) > limit
      )
        throw new Error(
          "El documento supera el límite del comparador o está dañado.",
        );
      const start =
        local +
        30 +
        view.getUint16(local + 26, true) +
        view.getUint16(local + 28, true);
      if (start + size > end || (method !== 0 && method !== 8))
        throw new Error("Formato DOCX incompatible.");
      const compressed = new Blob([buffer.slice(start, start + size)]);
      const stream =
        method === 8
          ? compressed
              .stream()
              .pipeThrough(new DecompressionStream("deflate-raw"))
          : compressed.stream();
      const reader = stream.getReader();
      const chunks: string[] = [];
      let total = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > limit) {
          await reader.cancel();
          throw new Error("El texto del DOCX supera el límite del comparador.");
        }
        chunks.push(decoder.decode(value, { stream: true }));
      }
      chunks.push(decoder.decode());
      const doc = new DOMParser().parseFromString(
        chunks.join(""),
        "application/xml",
      );
      const ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
      const paragraphs = Array.from(
        doc.getElementsByTagNameNS(ns, "p"),
        (node) =>
          Array.from(
            node.getElementsByTagNameNS(ns, "t"),
            (text) => text.textContent,
          )
            .join("")
            .trim(),
      ).filter(Boolean);
      if (doc.querySelector("parsererror") || paragraphs.length === 0)
        throw new Error("El DOCX no contiene párrafos legibles.");
      return paragraphs;
    }
    offset +=
      46 +
      nameLength +
      view.getUint16(offset + 30, true) +
      view.getUint16(offset + 32, true);
  }
  throw new Error("No se encontró el texto del DOCX.");
}

const splitText = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

export async function readDocumentParagraphs(file: File) {
  if (file.size > 8_000_000) throw new Error("Usa archivos de hasta 8 MB.");
  if (/\.docx$/i.test(file.name)) return readDocx(file);
  if (/\.txt$/i.test(file.name)) return splitText(await file.text());
  throw new Error("La vista de texto admite Word (.docx) o texto (.txt).");
}

export function DocumentVersions({
  example,
}: {
  example?: { name: string; text: string };
}) {
  const [files, setFiles] = useState<{ original?: File; corrected?: File }>({});
  const [result, setResult] = useState<Change[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <form
      className={styles.workflowPanel}
      onSubmit={async (event) => {
        event.preventDefault();
        if (!files.corrected) return;
        setBusy(true);
        setError("");
        setResult(null);
        try {
          const [before, after] = await Promise.all([
            files.original
              ? readDocumentParagraphs(files.original)
              : splitText(example?.text ?? ""),
            readDocumentParagraphs(files.corrected),
          ]);
          if (!before.length || !after.length)
            throw new Error("Ambas versiones necesitan texto.");
          if (Math.max(before.length, after.length) > 500)
            throw new Error(
              "La comparación admite hasta 500 párrafos por versión.",
            );
          setResult(compareParagraphs(before, after));
        } catch (cause) {
          setError(
            cause instanceof Error
              ? cause.message
              : "No se pudieron comparar las versiones.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className={styles.workflowGrid}>
        <label className={styles.formField}>
          Versión anterior{example && <small>{example.name}</small>}
          <input
            type="file"
            accept=".docx,.txt"
            required={!example}
            disabled={busy}
            onChange={(event) => {
              setFiles((previous) => ({
                ...previous,
                original: event.target.files?.[0],
              }));
              setResult(null);
            }}
          />
        </label>
        <label className={styles.formField}>
          Versión corregida
          <input
            type="file"
            accept=".docx,.txt"
            required
            disabled={busy}
            onChange={(event) => {
              setFiles((previous) => ({
                ...previous,
                corrected: event.target.files?.[0],
              }));
              setResult(null);
            }}
          />
        </label>
      </div>
      <button type="submit" className={styles.btnSecondary} disabled={busy}>
        {busy ? "Comparando…" : "Comparar versiones"}
      </button>
      {error && <p role="alert">{error}</p>}
      {result &&
        (result.length ? (
          <ol
            className={styles.versionChanges}
            aria-label="Cambios entre versiones"
          >
            {result.map(({ before, after }, index) => (
              <li key={index}>
                <strong>
                  {before && after
                    ? "Modificado"
                    : before
                      ? "Eliminado"
                      : "Añadido"}
                </strong>
                {before && <del>{before}</del>}
                {after && <ins>{after}</ins>}
              </li>
            ))}
          </ol>
        ) : (
          <p role="status">El texto es igual en ambas versiones.</p>
        ))}
    </form>
  );
}

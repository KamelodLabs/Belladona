import { useState } from "react";
import { fold, type Item } from "./model";
import { Btn } from "./ui";

export type Citation = { file: Item; line: number; text: string };

export function SourcePassages({
  files,
  choose,
  initial,
}: {
  files: Item[];
  choose: (citation: Citation) => void;
  initial: boolean;
}) {
  const [id, setId] = useState("");
  const [query, search] = useState("");
  const [limit, more] = useState(12);
  const [open, expand] = useState(initial);
  const file = files.find((f) => f.id === id) ?? files[0];
  if (!file) return null;
  const terms = fold(query).trim().split(/\s+/);
  const matches = open
    ? (file.text ?? "")
        .split(/\r?\n/)
        .map((text, i) => ({ text: text.trim(), line: i + 1, file }))
        .filter(
          (row) =>
            row.text && terms.every((term) => fold(row.text).includes(term)),
        )
    : [];
  return (
    <details
      className="sourcePassages"
      open={open}
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>Comparar con otro documento</summary>
      {open && (
        <>
          <select
            aria-label="Fuente del expediente"
            value={file.id}
            onChange={(e) => {
              setId(e.target.value);
              more(12);
            }}
          >
            {files.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <input
            type="search"
            aria-label="Buscar pasaje en la fuente"
            placeholder="Buscar en el texto extraído…"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              more(12);
            }}
          />
          <small>
            Elige un pasaje para comparar. El original se conserva hasta que
            apliques el cambio.
          </small>
          <div>
            {matches.slice(0, limit).map((row) => (
              <Btn key={row.line} onClick={() => choose(row)}>
                <small>§ {row.line}</small>
                {row.text}
              </Btn>
            ))}
            {!matches.length && <p>Sin coincidencias en esta fuente.</p>}
            {limit < matches.length && (
              <Btn onClick={() => more(limit + 12)}>Ver más pasajes</Btn>
            )}
          </div>
        </>
      )}
    </details>
  );
}

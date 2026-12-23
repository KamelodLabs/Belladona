/** The library and a document on a phone: reading only. */
import { List, Lock, MessageSquare, GitCompare } from "lucide-react";
import type { Document, Matter } from "../../contracts";
import { useState } from "react";
import {
  Banner,
  Button,
  Menu,
  MenuItem,
  Modal,
  SearchField,
  Tag,
} from "@/shared/ui";
import { fileKind, matches, pagesOf, versionOf, searchPassages } from "./model";

const title = (d: Document) => d.title ?? d.name.replace(/\.[^.]+$/, "");

export function PhoneList({
  docs,
  matters,
  first,
  query,
  onQuery,
  onOpen,
}: {
  docs: Document[];
  matters: Matter[];
  /** The matter listed first, under its own name. */
  first?: string;
  query: string;
  onQuery: (q: string) => void;
  onOpen: (doc: Document) => void;
}) {
  const hits = searchPassages(docs, query).groups.map((g) => g.doc.id);
  const shown = docs.filter(
    (d) => !query.trim() || matches(d.name, query) || hits.includes(d.id),
  );
  const matter = (id?: string) => {
    const m = matters.find((x) => x.id === id);
    return m?.folderName ?? m?.name;
  };
  const group = (name: string, list: Document[], other?: boolean) =>
    list.length > 0 && (
      <section>
        <h2>{name}</h2>
        <ul>
          {list.map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => onOpen(d)}>
                <Tag>{fileKind(d.name)}</Tag>
                <b>{title(d)}</b>
                <small data-issue={d.review === "no_text" || undefined}>
                  {other
                    ? [matter(d.matter), "v" + versionOf(d)]
                        .filter(Boolean)
                        .join(" · ")
                    : (d.detail ?? "v" + versionOf(d))}
                </small>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <div className="dc-phone">
      <SearchField label="Buscar documentos" value={query} set={onQuery} />
      {group(
        matters.find((m) => m.id === first)?.name ?? "",
        shown.filter((d) => d.matter === first),
      )}
      {group(
        "Otros expedientes",
        shown.filter((d) => d.matter !== first),
        true,
      )}
      {!shown.length && <p>Sin documentos.</p>}
    </div>
  );
}

export function PhoneReading({
  doc,
  internal,
}: {
  doc: Document;
  /** False for guests and externals: comments and pending changes stay in. */
  internal: boolean;
}) {
  const [reading, readNotes] = useState(false);
  const blocks = pagesOf(doc).flatMap((s) => s.blocks);
  const jump = (i: number) =>
    document.getElementById("dc-clause-" + i)?.scrollIntoView();
  const redline = internal ? doc.redline : undefined;
  const clauses = redline
    ? redline.map((r) => r.title)
    : blocks.map((b) => b.clause ?? b.text.slice(0, 40));
  const changed = redline?.flatMap((r, i) =>
    r.parts.some((p) => typeof p !== "string") ? [[r.title, i] as const] : [],
  );
  return (
    <div className="dc-reading">
      <Banner tone="info" icon={Lock}>
        Para editar, abre Galeeuz en una computadora
      </Banner>
      <p className="dc-meta">
        v{versionOf(doc)}
        {internal && doc.origin?.startsWith("Recibida") && " · Contraparte"}
        {internal &&
          !!doc.pending &&
          " · " + doc.pending + " cambios pendientes"}{" "}
        · solo lectura
      </p>
      <article className="dc-sheet" data-theme="light" lang={doc.language}>
        {redline
          ? redline.map((r, i) => (
              <section key={i} id={"dc-clause-" + i}>
                <h3>{r.title}</h3>
                <p>
                  {r.parts.map((p, j) =>
                    typeof p === "string" ? (
                      p
                    ) : p.del !== undefined ? (
                      <del key={j}>{p.del}</del>
                    ) : (
                      <ins key={j}>{p.ins}</ins>
                    ),
                  )}
                </p>
              </section>
            ))
          : blocks.map((b, i) => (
              <p key={i} id={"dc-clause-" + i}>
                {b.text}
              </p>
            ))}
        {!redline && !blocks.length && <p>Sin texto disponible.</p>}
      </article>
      <div className="dc-dock">
        <Menu
          label="Cláusulas"
          trigger={(p) => (
            <Button icon={List} disabled={!clauses.length} {...p}>
              Cláusulas
            </Button>
          )}
        >
          {clauses.map((c, i) => (
            <MenuItem key={i} onClick={() => jump(i)}>
              {c}
            </MenuItem>
          ))}
        </Menu>
        {internal && (
          <>
            <Menu
              label="Cambios"
              trigger={(p) => (
                <Button icon={GitCompare} disabled={!changed?.length} {...p}>
                  Cambios
                </Button>
              )}
            >
              {changed?.map(([name, i]) => (
                <MenuItem key={i} onClick={() => jump(i)}>
                  {name}
                </MenuItem>
              ))}
            </Menu>
            <Button
              icon={MessageSquare}
              disabled={!doc.notes?.length}
              onClick={() => readNotes(true)}
            >
              Comentarios
            </Button>
          </>
        )}
      </div>
      {reading && (
        <Modal title="Comentarios" exit={() => readNotes(false)}>
          {doc.notes?.map((n, i) => (
            <article key={i}>
              <blockquote>{n.quote}</blockquote>
              <p>
                <b>{n.author}</b> {n.body}
              </p>
            </article>
          ))}
        </Modal>
      )}
    </div>
  );
}

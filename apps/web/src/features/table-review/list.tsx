// The reviews of one matter, and how to start the first.
import {
  BookOpen,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleX,
  Plus,
  Table2,
} from "lucide-react";
import { useState } from "react";
import type { Review } from "../../contracts";
import { Button, SearchField } from "@/shared/ui";
import { moment, workCounts } from "../matters/model";
import { fold } from "../overview/model";
import { counters } from "./model";
import { playbooks } from "./playbooks";

const states = [
  ["sin verificar", CircleDashed, "unverified"],
  ["verificadas", CircleCheck, "verified"],
  ["por revisar", CircleAlert, "review"],
  ["con problema", CircleX, "issue"],
] as const;

export function reviewRow(r: Review) {
  const t = r.table;
  const c = t && counters(t);
  const old = workCounts(r);
  return {
    documents: t ? t.documentIds.length : (r.ids?.length ?? 0),
    columns: t ? t.columns.length : (r.columns?.length ?? 0),
    source: t?.playbook ? "Playbook " + t.playbook.name : "Columnas propias",
    counts: c
      ? [c.unverified, c.verified, c.needs_review, c.problem]
      : [old.unverified, old.verified, old.review, old.problem].map(
          (n) => n ?? 0,
        ),
  };
}

export function ReviewList({
  reviews,
  today,
  readOnly,
  onOpen,
  onNew,
  onStart,
}: {
  reviews: Review[];
  today: string;
  readOnly: boolean;
  onOpen: (review: Review) => void;
  onNew: () => void;
  /** A playbook id, or nothing to start with own columns. */
  onStart: (playbook?: string) => void;
}) {
  const [q, search] = useState("");
  if (!reviews.length)
    return (
      <div className="tr-none">
        <Table2 aria-hidden="true" />
        <h2>Aún no hay revisiones en este expediente</h2>
        <p>
          Una revisión responde las mismas preguntas sobre muchos documentos, en
          una tabla. Cada respuesta cita su fuente y alguien la verifica.
        </p>
        {!readOnly && (
          <>
            <h3>Empezar desde un playbook</h3>
            <ul>
              {playbooks.map((b) => (
                <li key={b.id}>
                  <BookOpen aria-hidden="true" />
                  <span>
                    <b>{b.name + (b.party ? ` (${b.party})` : "")}</b>
                    <small>{b.summary}</small>
                  </span>
                  <small>{b.columns.length} columnas</small>
                  <Button size="compact" onClick={() => onStart(b.id)}>
                    Usar
                  </Button>
                </li>
              ))}
            </ul>
            <Button variant="ghost" icon={Plus} onClick={() => onStart()}>
              Empezar con columnas propias
            </Button>
          </>
        )}
      </div>
    );
  return (
    <div className="tr-list">
      <div className="tr-list-tools">
        <SearchField label="Buscar revisiones" value={q} set={search} />
        {!readOnly && (
          <Button variant="primary" icon={Plus} onClick={onNew}>
            Nueva revisión
          </Button>
        )}
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Revisión</th>
            <th scope="col">Documentos</th>
            <th scope="col">Columnas</th>
            <th scope="col">
              Sin verificar · Verificada · Por revisar · Problema
            </th>
            <th scope="col">Actualizada</th>
          </tr>
        </thead>
        <tbody>
          {reviews
            .filter((r) => fold(r.name).includes(fold(q.trim())))
            .toSorted((a, b) => b.at - a.at)
            .map((r) => {
              const row = reviewRow(r);
              return (
                <tr key={r.id} onClick={() => onOpen(r)}>
                  <td>
                    <Table2 aria-hidden="true" />
                    <button type="button">
                      <b>{r.name}</b>
                      <small>{row.source}</small>
                    </button>
                  </td>
                  <td>{row.documents || "—"}</td>
                  <td>{row.columns || "—"}</td>
                  <td>
                    <span className="tr-tally">
                      {states.map(([words, Icon, status], i) => (
                        <span
                          key={status}
                          data-status={status}
                          role="img"
                          aria-label={row.counts[i] + " " + words}
                        >
                          <Icon aria-hidden="true" />
                          {row.counts[i]}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td>
                    {moment(r.at, today)}
                    {r.owner && " · " + r.owner}
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
}

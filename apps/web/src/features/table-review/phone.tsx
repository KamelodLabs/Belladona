// The phone reads a review: documents that open to their cells.
import {
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleX,
  FileText,
  Lock,
} from "lucide-react";
import { useState } from "react";
import type { Document, TableReview } from "../../contracts";
import { Banner } from "@/shared/ui";
import { Header } from "../overview/ui";
import { answerText, cellAt, counters, isStale, stateName } from "./model";

const icons = {
  unverified: CircleDashed,
  verified: CircleCheck,
  needs_review: CircleAlert,
  problem: CircleX,
};

const short = (name: string) =>
  name.replace(/^(\S)\S*\s+/, (_, initial) => initial + ". ");

function summary(table: TableReview, docId: string) {
  const cells = table.cells.filter((c) => c.docId === docId);
  const c = counters({ ...table, cells });
  return [
    cells.length + " celdas",
    c.verified &&
      c.verified + (c.verified === 1 ? " verificada" : " verificadas"),
    c.needs_review && c.needs_review + " por revisar",
    c.problem && c.problem + (c.problem === 1 ? " problema" : " problemas"),
    c.unverified && c.unverified + " sin verificar",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function PhoneReview({
  title,
  table,
  get,
  person,
  initial,
}: {
  title: string;
  table: TableReview;
  get: (id: string) => Document | undefined;
  person: (by: string) => string;
  initial?: string;
}) {
  const [open, set] = useState<string | undefined>(
    initial ?? table.documentIds[0],
  );
  return (
    <div className="tr-phone">
      <Header title={title} />
      <Banner tone="info" icon={Lock}>
        Para editar, abre Galeeuz en una computadora
      </Banner>
      <p>
        {table.documentIds.length} documentos · toca uno para ver sus celdas
      </p>
      <ul>
        {table.documentIds.map((id) => {
          const shown = open === id;
          const Chevron = shown ? ChevronDown : ChevronRight;
          return (
            <li key={id}>
              <button
                type="button"
                aria-expanded={shown}
                onClick={() => set(shown ? undefined : id)}
              >
                <FileText aria-hidden="true" />
                <span>
                  <b>{get(id)?.name ?? "Documento eliminado"}</b>
                  <small>{summary(table, id)}</small>
                </span>
                <Chevron aria-hidden="true" />
              </button>
              {shown && (
                <dl>
                  {table.columns.map((column) => {
                    const cell = cellAt(table, id, column.id);
                    if (!cell) return null;
                    const stale = isStale(table, cell);
                    const { human } = cell;
                    const Icon = icons[human.state];
                    return (
                      <div key={column.id}>
                        <dt>{column.name}</dt>
                        <dd>{answerText(table, cell)}</dd>
                        {(cell.run.state === "answered" ||
                          cell.run.state === "not_found") && (
                          <dd data-state={stale ? "stale" : human.state}>
                            <Icon aria-hidden="true" />
                            {stale ? "Desactualizada" : stateName[human.state]}
                            {human.state === "verified" &&
                              !stale &&
                              " · " + short(person(human.by))}
                          </dd>
                        )}
                      </div>
                    );
                  })}
                </dl>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

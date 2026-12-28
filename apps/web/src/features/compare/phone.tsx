/** Two versions on a phone: one change at a time, reading only. */
import { ChevronLeft, ChevronRight, List, Lock } from "lucide-react";
import { useState } from "react";
import { Banner, Button, Menu, MenuItem } from "../../shared/ui";
import { Header } from "../overview/ui";
import { paragraphs, type Comparison } from "./model";

export function PhoneCompare({
  result,
  blocked,
  from,
  to,
}: {
  result?: Comparison;
  /** Why there is nothing to read, when a side has no text. */
  blocked?: string;
  /** Such as `v1 Final`. */
  from: string;
  to: string;
}) {
  const changes = result?.changes.filter((c) => c.type !== "format") ?? [];
  const [at, set] = useState(0);
  const list = result ? paragraphs(result, "both") : [];
  // Only the clauses something happened in, each under its title.
  const shown = new Set<number>();
  let title = -1;
  list.forEach((p, i) => {
    if (p.heading) title = i;
    if (!p.parts.some((r) => r.type)) return;
    if (title >= 0) shown.add(title);
    shown.add(i);
  });
  function show(i: number) {
    const next = (i + changes.length) % changes.length;
    set(next);
    document
      .querySelector(`[data-change="${changes[next]!.id}"]`)
      ?.scrollIntoView({ block: "center" });
  }
  return (
    <>
      <Header title="Comparar" />
      <div className="dc-reading">
        <Banner tone="info" icon={Lock}>
          Para editar, abre Galeeuz en una computadora
        </Banner>
        <p className="dc-meta">
          {from} → {to} · en línea · solo lectura
        </p>
        <article className="dc-sheet" data-theme="light">
          {list.map(
            (p, i) =>
              shown.has(i) && (
                <p key={i} data-heading={p.heading || undefined}>
                  {p.parts.map((r, j) => {
                    const Tag = !r.type
                      ? "span"
                      : r.type === "del"
                        ? "del"
                        : "ins";
                    return (
                      <Tag key={j} data-change={r.change}>
                        {r.text}
                      </Tag>
                    );
                  })}
                </p>
              ),
          )}
          {!changes.length && (
            <p>
              {blocked ??
                (result
                  ? "No hay cambios que mostrar."
                  : "La comparación supera el límite local.")}
            </p>
          )}
        </article>
        <div className="dc-dock">
          <Button
            icon={ChevronLeft}
            disabled={!changes.length}
            onClick={() => show(at - 1)}
          >
            Anterior
          </Button>
          <Menu
            label="Cambios"
            trigger={(p) => (
              <Button icon={List} disabled={!changes.length} {...p}>
                {changes.length ? at + 1 : 0} de {changes.length}
              </Button>
            )}
          >
            {changes.map((c, i) => (
              <MenuItem key={c.id} onClick={() => show(i)}>
                {c.clause}: {c.after || c.before}
              </MenuItem>
            ))}
          </Menu>
          <Button
            icon={ChevronRight}
            disabled={!changes.length}
            onClick={() => show(at + 1)}
          >
            Siguiente
          </Button>
        </div>
      </div>
    </>
  );
}

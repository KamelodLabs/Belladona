/** Small pieces the `Despacho` screens share. */
import type { ReactNode } from "react";

const dates = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
/** `12 ene 2027`. Anything that is not a local day reads as a dash. */
export function shortDay(day: string | number) {
  const date = new Date(
    typeof day === "string" && day.length === 10 ? day + "T12:00" : day,
  );
  return !day || Number.isNaN(date.getTime())
    ? "—"
    : dates.format(date).replaceAll(".", "").replaceAll(" de ", " ");
}

export function Tabs({ at }: { at: string }) {
  return (
    <nav className="tabs ui-tabs fm-tabs" aria-label="Despacho">
      {[
        ["playbooks", "Playbooks"],
        ["templates", "Plantillas"],
        ["scheduled", "Programado"],
        ["team", "Equipo"],
        ["settings", "Ajustes"],
      ].map(([key, label]) => (
        <a
          key={key}
          href={"/firm/" + key + (key === "settings" ? "/profile" : "")}
          aria-current={at === key ? "page" : undefined}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}

export type Column<T> = [head: string, cell: (row: T) => ReactNode];
export function Grid<T>({
  label,
  columns,
  rows,
  keyOf,
  selected,
  onRow,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  keyOf: (row: T) => string;
  selected?: string;
  onRow?: (row: T) => void;
}) {
  return (
    <table className="fm-table" aria-label={label}>
      <thead>
        <tr>
          {columns.map(([head], i) => (
            <th key={head || i} scope="col">
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr
            key={keyOf(r)}
            aria-selected={selected ? selected === keyOf(r) : undefined}
            onClick={onRow && (() => onRow(r))}
          >
            {columns.map(([head, cell], i) => (
              <td key={head || i}>{cell(r)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const Note = ({ children }: { children: ReactNode }) => (
  <p className="fm-note">{children}</p>
);

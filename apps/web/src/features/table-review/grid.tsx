// The table itself. It draws what it is given; the screen owns every state.
import {
  Banknote,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  CircleX,
  FileText,
  Hash,
  History,
  Languages,
  LoaderCircle,
  Lock,
  Minus,
  SearchX,
  ShieldCheck,
  ToggleLeft,
  TriangleAlert,
  Type,
  X,
  Ban,
} from "lucide-react";
import {
  Fragment,
  memo,
  type KeyboardEvent,
  type MouseEvent,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import type {
  AnswerType,
  Document,
  ReviewCell,
  ReviewColumn,
  TableReview,
} from "../../contracts";
import { answerText, isStale, stateName } from "./model";

export const typeIcons: Record<AnswerType, typeof Type> = {
  text: Type,
  option: Type,
  date: Calendar,
  amount: Banknote,
  number: Hash,
  yes_no: ToggleLeft,
  verdict: ShieldCheck,
};

const stateIcons = {
  unverified: CircleDashed,
  verified: CircleCheck,
  needs_review: CircleAlert,
  problem: CircleX,
};

const verdictIcons = {
  complies: ShieldCheck,
  deviation: TriangleAlert,
  unacceptable: Ban,
  missing_data: CircleHelp,
};

/** What one cell shows. `framed` is the standalone sample of a state. */
export function CellBody({
  cell,
  column,
  stale,
  expanded,
  chip,
  framed,
  onRetry,
}: {
  cell: ReviewCell;
  column: Pick<ReviewColumn, "type" | "width">;
  stale?: boolean;
  expanded?: boolean;
  /** The number on the citation chip when it is not the citation count. */
  chip?: number;
  framed?: boolean;
  onRetry?: () => void;
}) {
  const { run, human } = cell;
  if (run.state === "running")
    return (
      <span className="tr-body tr-running">
        <span className="tr-bars" data-short={(column.width ?? 0) <= 110}>
          <i />
          {framed && <i />}
        </span>
        {framed && <LoaderCircle className="ui-spin" aria-hidden="true" />}
      </span>
    );
  if (run.state === "not_run")
    return (
      <span className="tr-body">
        <span className="tr-text">
          <Minus aria-hidden="true" />
          No revisado
        </span>
      </span>
    );
  if (run.state === "failed")
    return (
      <span className="tr-body tr-failed">
        <span className="tr-text">
          <TriangleAlert aria-hidden="true" />
          {framed ? "Falló: " + run.reason : "Falló"}
          {!framed && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onRetry?.();
              }}
            >
              Reintentar
            </button>
          )}
        </span>
      </span>
    );
  const Mark =
    framed && human.state === "problem" ? CircleX : stateIcons[human.state];
  const verdict =
    run.state === "answered" && run.answer.type === "verdict"
      ? run.answer.value
      : undefined;
  const count = run.state === "answered" ? run.citationIds.length : 0;
  const compact = run.state === "not_found" && (column.width ?? 999) <= 110;
  const Verdict = verdict && verdictIcons[verdict];
  return (
    <span className="tr-body" data-compact={compact || undefined}>
      <span className="tr-text" data-clamp={!expanded || undefined}>
        {run.state === "not_found" ? (
          <>
            {!compact && <SearchX aria-hidden="true" />}
            <span>No encontrado</span>
          </>
        ) : Verdict ? (
          <span className="tr-verdict" data-verdict={verdict}>
            <Verdict aria-hidden="true" />
            {run.text}
          </span>
        ) : (
          <>
            {run.answer.type === "yes_no" &&
              (run.answer.value ? (
                <Check aria-hidden="true" />
              ) : (
                <X aria-hidden="true" />
              ))}
            {run.text}
          </>
        )}
      </span>
      <span className="tr-side">
        {cell.locked ? (
          <Lock aria-hidden="true" />
        ) : stale ? (
          <History aria-hidden="true" data-mark="stale" />
        ) : count ? (
          <span className="tr-chip">{chip ?? count}</span>
        ) : (
          <span />
        )}
        <Mark aria-hidden="true" data-mark={human.state} />
      </span>
      {expanded && (
        <span className="tr-less" data-less="">
          Ver menos
        </span>
      )}
    </span>
  );
}

export const cellName = (
  table: TableReview,
  cell: ReviewCell,
  doc: string,
  column: string,
) =>
  [
    doc,
    column,
    cell.run.state === "running" ? "En curso" : answerText(table, cell),
    ...(cell.run.state === "answered" || cell.run.state === "not_found"
      ? [isStale(table, cell) ? "Desactualizada" : stateName[cell.human.state]]
      : []),
  ].join(", ");

export type GridProps = {
  table: TableReview;
  get: (id: string) => Document | undefined;
  grouped: boolean;
  /** Row and column of the one tab stop; column 0 is the document. */
  focus: [number, number];
  /** Keys of the cells shown in full. */
  expanded: string[];
  selected: string[];
  closed: string[];
  open?: string;
  /** Cells cited by the agent, with the number of the point. */
  cited?: Record<string, number>;
  /** Column whose menu or editor is open. */
  menu?: string;
  order?: string[];
  /** Cells a counter or a chip highlights; rows stay. */
  lit?: string[];
  onCell?: (docId: string, columnId: string) => void;
  onExpand?: (key: string) => void;
  onSelect?: (docId: string) => void;
  onGroup?: (group: string) => void;
  onColumn?: (columnId: string, header: HTMLElement) => void;
  onRetry?: (docId: string, columnId: string) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLTableElement>) => void;
};

/** Documents in the order of the rows, grouped as the review says. */
export function gridRows(
  table: TableReview,
  grouped: boolean,
  order = table.documentIds,
) {
  if (!grouped || !table.groups)
    return [{ group: "", ids: order }] as { group: string; ids: string[] }[];
  const names = [...new Set(table.documentIds.map((d) => table.groups![d]!))];
  return names.map((group) => ({
    group,
    ids: order.filter((d) => table.groups![d] === group),
  }));
}

type RowProps = {
  table: TableReview;
  docId: string;
  doc?: Document;
  columns: ReviewColumn[];
  cells: (ReviewCell | undefined)[];
  number: number;
  row: number;
  focused: number;
  selected: boolean;
  expanded: string[];
  open?: string;
  cited?: Record<string, number>;
  lit?: string[];
  actions: Pick<GridProps, "onCell" | "onExpand" | "onSelect" | "onRetry">;
};

const Row = memo(
  function Row({
    table,
    docId,
    doc,
    columns,
    cells,
    number,
    row,
    focused,
    selected,
    expanded,
    open,
    cited,
    lit,
    actions,
  }: RowProps) {
    const name = doc?.name ?? "Documento eliminado";
    return (
      <tr aria-rowindex={row + 3} data-selected={selected || undefined}>
        <th
          scope="row"
          role="rowheader"
          aria-selected={selected}
          tabIndex={focused === 0 ? 0 : -1}
          data-at={row + ":0"}
        >
          <span className="tr-doc">
            <label className="tr-pick">
              <span>{number}</span>
              <input
                type="checkbox"
                tabIndex={-1}
                aria-label={"Seleccionar " + name}
                checked={selected}
                onChange={() => actions.onSelect?.(docId)}
              />
            </label>
            <span className="tr-name">
              {name}
              {doc?.tags?.map((tag) => (
                <small key={tag}>
                  <Languages aria-hidden="true" />
                  {tag}
                </small>
              ))}
            </span>
          </span>
        </th>
        {columns.map((column, i) => {
          const cell = cells[i];
          const key = docId + ":" + column.id;
          if (!cell)
            return <td key={column.id} role="gridcell" data-run="not_run" />;
          const stale = isStale(table, cell);
          return (
            <td
              key={column.id}
              role="gridcell"
              aria-label={cellName(table, cell, name, column.name)}
              aria-selected={open === key}
              tabIndex={focused === i + 1 ? 0 : -1}
              data-at={row + ":" + (i + 1)}
              data-key={key}
              data-run={cell.run.state}
              data-type={column.type}
              data-state={cell.human.state}
              data-stale={stale || undefined}
              data-locked={cell.locked ? "" : undefined}
              data-cited={cited?.[key] ? "" : undefined}
              data-lit={lit?.includes(key) ? "" : undefined}
              onClick={(e: MouseEvent) => {
                if ((e.target as Element).closest("[data-less]"))
                  actions.onExpand?.(key);
                else actions.onCell?.(docId, column.id);
              }}
              onDoubleClick={() => actions.onExpand?.(key)}
            >
              <CellBody
                cell={cell}
                column={column}
                stale={stale}
                expanded={expanded.includes(key)}
                chip={cited?.[key]}
                onRetry={
                  actions.onRetry && (() => actions.onRetry!(docId, column.id))
                }
              />
            </td>
          );
        })}
      </tr>
    );
  },
  // Only the row whose cells changed renders again while a run fills the table.
  (a, b) =>
    a.doc === b.doc &&
    a.number === b.number &&
    a.row === b.row &&
    a.focused === b.focused &&
    a.selected === b.selected &&
    a.expanded === b.expanded &&
    a.open === b.open &&
    a.cited === b.cited &&
    a.lit === b.lit &&
    a.actions === b.actions &&
    a.columns.length === b.columns.length &&
    a.columns.every((c, i) => c === b.columns[i]) &&
    a.cells.every((c, i) => c === b.cells[i]),
);

export function ReviewGrid({
  table,
  get,
  grouped,
  focus,
  expanded,
  selected,
  closed,
  open,
  cited,
  menu,
  order,
  lit,
  onCell,
  onExpand,
  onSelect,
  onGroup,
  onColumn,
  onRetry,
  onKeyDown,
}: GridProps) {
  const columns = table.columns.filter((c) => !c.hidden);
  const byKey = new Map(
    table.cells.map((c) => [c.docId + ":" + c.columnId, c]),
  );
  const groups = gridRows(table, grouped, order);
  // Rows are memoized: they must call the handlers of the latest render, or a
  // second selection would overwrite the first.
  const latest = useRef({ onCell, onExpand, onSelect, onRetry });
  useLayoutEffect(() => {
    latest.current = { onCell, onExpand, onSelect, onRetry };
  });
  const retries = !!onRetry;
  const actions = useMemo<RowProps["actions"]>(
    () => ({
      onCell: (...x) => latest.current.onCell?.(...x),
      onExpand: (...x) => latest.current.onExpand?.(...x),
      onSelect: (...x) => latest.current.onSelect?.(...x),
      onRetry: retries ? (...x) => latest.current.onRetry?.(...x) : undefined,
    }),
    [retries],
  );
  let row = -1;
  return (
    <table
      className="tr-grid"
      role="grid"
      aria-label="Respuestas por documento"
      aria-rowcount={table.documentIds.length + 2}
      aria-colcount={columns.length + 1}
      aria-multiselectable="true"
      onKeyDown={onKeyDown}
      style={{
        inlineSize: columns.reduce((n, c) => n + (c.width ?? 160), 276),
      }}
    >
      <colgroup>
        <col style={{ inlineSize: 276 }} />
        {columns.map((c) => (
          <col key={c.id} style={{ inlineSize: c.width ?? 160 }} />
        ))}
      </colgroup>
      <thead>
        <tr aria-rowindex={1}>
          <th scope="col">
            <span className="tr-head">
              <FileText aria-hidden="true" />
              Documento · {table.documentIds.length}
            </span>
          </th>
          {columns.map((c) => {
            const failed = table.cells.some(
              (x) => x.columnId === c.id && x.run.state === "failed",
            );
            const Icon = failed ? TriangleAlert : typeIcons[c.type];
            return (
              <th
                key={c.id}
                scope="col"
                data-failed={failed || undefined}
                data-open={menu === c.id || undefined}
              >
                <button
                  type="button"
                  className="tr-head"
                  aria-haspopup="menu"
                  aria-expanded={menu === c.id}
                  onClick={(e) => onColumn?.(c.id, e.currentTarget)}
                >
                  <Icon aria-hidden="true" />
                  <span>{c.name}</span>
                </button>
              </th>
            );
          })}
        </tr>
        <tr className="tr-compare" aria-rowindex={2}>
          <th scope="row">Se compara contra</th>
          {columns.map((c) => (
            <td key={c.id}>
              {c.compare ? (
                <span className="tr-select">
                  <select aria-label={"Se compara contra: " + c.name}>
                    <option>{c.compare}</option>
                  </select>
                  <ChevronDown aria-hidden="true" />
                </span>
              ) : (
                "—"
              )}
            </td>
          ))}
        </tr>
      </thead>
      {groups.map(({ group, ids }, at) => {
        const shown = !closed.includes(group);
        const first =
          1 + groups.slice(0, at).reduce((n, g) => n + g.ids.length, 0);
        return (
          <tbody key={group || "all"}>
            {group && (
              <tr className="tr-group">
                <th colSpan={columns.length + 1} scope="rowgroup">
                  <button
                    type="button"
                    aria-expanded={shown}
                    onClick={() => onGroup?.(group)}
                  >
                    {shown ? (
                      <ChevronDown aria-hidden="true" />
                    ) : (
                      <ChevronRight aria-hidden="true" />
                    )}
                    <b>{group}</b>
                    <small>
                      {ids.length}{" "}
                      {ids.length === 1 ? "documento" : "documentos"}
                    </small>
                  </button>
                </th>
              </tr>
            )}
            {shown &&
              ids.map((docId, i) => {
                const at = ++row;
                return (
                  <Fragment key={docId}>
                    <Row
                      table={table}
                      docId={docId}
                      doc={get(docId)}
                      columns={columns}
                      cells={columns.map((c) => byKey.get(docId + ":" + c.id))}
                      number={first + i}
                      row={at}
                      focused={focus[0] === at ? focus[1] : -1}
                      selected={selected.includes(docId)}
                      expanded={expanded}
                      open={open}
                      cited={cited}
                      lit={lit}
                      actions={actions}
                    />
                  </Fragment>
                );
              })}
          </tbody>
        );
      })}
    </table>
  );
}

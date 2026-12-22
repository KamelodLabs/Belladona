import { FolderOpen, type LucideIcon } from "lucide-react";
import { Fragment, type ReactNode } from "react";

export function FieldRows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="ui-fields">
      {rows.map(([key, value]) => (
        <Fragment key={key}>
          <dt>{key}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/**
 * Rows for a `.ui-table` that is still loading; the table takes `aria-busy`.
 * Each entry, in pixels, is the bar or bars of one column.
 */
export function SkeletonRows({
  rows = 1,
  widths = [16, [32, 280], 140, 72, 96],
}: {
  rows?: number;
  widths?: (number | number[])[];
}) {
  return Array.from({ length: rows }, (_, row) => (
    <tr key={row} className="ui-skeleton-row" aria-hidden="true">
      {widths.map((width, i) => (
        <td key={i}>
          {[width].flat().map((bar) => (
            <span key={bar} style={{ inlineSize: bar }} />
          ))}
        </td>
      ))}
    </tr>
  ));
}

export function EmptyState({
  icon: Icon = FolderOpen,
  title,
  action,
  variant,
  children,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  action?: ReactNode;
  variant?: "first-run" | "no-results" | "error";
  children?: ReactNode;
}) {
  return (
    <div
      className="empty ui-empty"
      data-variant={variant}
      role={variant === "error" ? "alert" : undefined}
    >
      <Icon aria-hidden="true" />
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ProgressBar({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  return (
    <div
      className="ui-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
    >
      <span style={{ inlineSize: value + "%" }} />
    </div>
  );
}

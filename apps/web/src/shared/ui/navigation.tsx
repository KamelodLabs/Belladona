import { ChevronDown, ChevronUp } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Menu, MenuItem } from "./menu";

/**
 * Underlined tabs: links with `aria-current` or buttons with `aria-selected`.
 * The change is instant.
 */
export function Tabs({
  as: Tag = "nav",
  label,
  children,
}: {
  as?: "nav" | "div";
  label?: string;
  children: ReactNode;
}) {
  return (
    <Tag className="tabs ui-tabs" aria-label={label}>
      {children}
    </Tag>
  );
}

export function SegmentedControl({
  label,
  value,
  options,
  onChange,
  states = {},
}: {
  label: string;
  value: string;
  options: [value: string, text: string][];
  onChange: (value: string) => void;
  states?: Record<string, "hover" | "focus">;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="ui-segmented">
      {options.map(([key, text]) => (
        <label key={key} className="ui-segment" data-state={states[key]}>
          <input
            type="radio"
            className="visually-hidden"
            name={name}
            value={key}
            checked={key === value}
            onChange={() => onChange(key)}
          />
          {text}
        </label>
      ))}
    </div>
  );
}

export const chipValue = (selected: string[]) =>
  selected.length > 1 ? String(selected.length) : (selected[0] ?? "");

export function FilterChip({
  label,
  options,
  selected,
  set,
  state,
  empty = "",
  counts,
  upWhenOpen,
}: {
  /** The chevron turns up while open even with counted options. */
  upWhenOpen?: boolean;
  /** Shown beside each option, which then draws its box. */
  counts?: number[];
  label: string;
  /** Said when nothing is chosen, such as `Todas`. */
  empty?: string;
  options: string[];
  selected: string[];
  set: (selected: string[]) => void;
  state?: "open";
}) {
  const value = chipValue(selected);
  const shown = value || empty;
  return (
    <Menu
      label={label}
      trigger={(props, open) => {
        const Chevron =
          (!counts || upWhenOpen) && (open || state) ? ChevronUp : ChevronDown;
        return (
          <button
            type="button"
            {...props}
            className="ui-chip"
            data-active={value ? true : undefined}
            data-state={state}
          >
            <span>{shown ? label + ":" : label}</span>
            {shown && <b>{shown}</b>}
            <Chevron aria-hidden="true" />
          </button>
        );
      }}
    >
      {options.map((option, i) => (
        <MenuItem
          key={option}
          className={counts && "ui-check-item"}
          shortcut={counts && String(counts[i])}
          selection="checkbox"
          checked={selected.includes(option)}
          onClick={() =>
            set(
              selected.includes(option)
                ? selected.filter((x) => x !== option)
                : [...selected, option],
            )
          }
        >
          {option}
        </MenuItem>
      ))}
    </Menu>
  );
}

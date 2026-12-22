import { ChevronDown, Search, X } from "lucide-react";
import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { IconButton } from "./button";

type FieldProps = {
  label: string;
  error?: string;
  help?: string;
  state?: "hover" | "focus";
};

function Shell({
  label,
  error,
  help,
  disabled,
  children,
}: FieldProps & {
  disabled?: boolean;
  children: (a11y: Record<string, unknown>) => ReactNode;
}) {
  const id = useId();
  const note = error || help;
  return (
    <div className="ui-field" data-disabled={disabled || undefined}>
      <label className="ui-field-label" htmlFor={id}>
        {label}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": note ? id + "-note" : undefined,
      })}
      {note && (
        <span
          id={id + "-note"}
          className={error ? "ui-field-error" : "ui-field-help"}
        >
          {note}
        </span>
      )}
    </div>
  );
}

export function TextField({
  label,
  error,
  help,
  state,
  area = false,
  ...props
}: FieldProps &
  Omit<ComponentPropsWithRef<"input">, "ref"> & {
    area?: boolean;
    rows?: number;
  }) {
  const Tag = (area ? "textarea" : "input") as "input";
  return (
    <Shell label={label} error={error} help={help} disabled={props.disabled}>
      {(a11y) => (
        <Tag className="ui-field-box" data-state={state} {...props} {...a11y} />
      )}
    </Shell>
  );
}

export type Options = (string | [value: string, text: string])[];

export function SelectField({
  label,
  error,
  help,
  state,
  options,
  readOnly,
  ...props
}: FieldProps &
  ComponentPropsWithRef<"select"> & { options: Options; readOnly?: boolean }) {
  return (
    <Shell label={label} error={error} help={help} disabled={props.disabled}>
      {(a11y) =>
        // A select has no read-only state: show the value as read-only text.
        readOnly ? (
          <input
            className="ui-field-box"
            readOnly
            value={String(props.value ?? props.defaultValue ?? "")}
            {...a11y}
          />
        ) : (
          <span className="ui-select">
            <select
              className="ui-field-box"
              data-state={state}
              {...props}
              {...a11y}
            >
              {options.map((option) => {
                const [value, text] =
                  typeof option === "string" ? [option, option] : option;
                return (
                  <option key={value} value={value}>
                    {text}
                  </option>
                );
              })}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        )
      }
    </Shell>
  );
}

export function SearchField({
  label,
  value,
  set,
  state,
  disabled,
  className = "",
}: {
  label: string;
  value: string;
  set: (value: string) => void;
  state?: "hover" | "focus";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      role="search"
      className={"ui-search " + className}
      data-state={state}
      data-disabled={disabled || undefined}
    >
      <Search aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        disabled={disabled}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            // The first Escape clears, the second leaves the field.
            if (value) {
              e.preventDefault();
              e.stopPropagation();
              set("");
            } else e.currentTarget.blur();
          }
          if (e.key === "Enter" && e.currentTarget.form) e.preventDefault();
        }}
      />
      {value && (
        <IconButton
          label="Borrar búsqueda"
          icon={X}
          size="compact"
          onClick={(e) => {
            set("");
            e.currentTarget.parentElement?.querySelector("input")?.focus();
          }}
        />
      )}
    </div>
  );
}

/** The search box of the previous screens. */
export function Find({
  value,
  set,
  hint = "Buscar…",
}: {
  value: string;
  set: (value: string) => void;
  hint?: string;
}) {
  return <SearchField className="find" label={hint} value={value} set={set} />;
}

export function Field({
  name,
  title,
  value = "",
  options,
  area = false,
  required = false,
  type = "text",
  hint,
}: {
  name: string;
  title: string;
  value?: string;
  options?: Options;
  area?: boolean;
  required?: boolean;
  type?: string;
  hint?: string;
}) {
  const common = { name, defaultValue: value, required };
  return options ? (
    <SelectField label={title} options={options} {...common} />
  ) : (
    <TextField
      label={title}
      placeholder={hint}
      area={area}
      {...(area ? { rows: 5 } : { type })}
      {...common}
    />
  );
}

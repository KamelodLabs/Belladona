import { useEffect, useRef, type ComponentProps } from "react";

type ChoiceProps = Omit<ComponentProps<"input">, "type" | "ref"> & {
  label: string;
  hideLabel?: boolean;
  state?: "hover" | "focus";
};

function Choice({
  type,
  kind,
  label,
  hideLabel,
  state,
  mixed,
  ...props
}: ChoiceProps & {
  type: "checkbox" | "radio";
  kind: string;
  mixed?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  // "Mixed" only exists as a DOM property.
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!mixed;
  });
  return (
    <label className="ui-choice">
      <input
        {...props}
        ref={ref}
        type={type}
        className={"ui-" + kind}
        role={kind === "switch" ? "switch" : undefined}
        aria-label={hideLabel ? label : undefined}
        data-state={state}
        data-mixed={mixed || undefined}
      />
      {!hideLabel && label}
    </label>
  );
}

export const Checkbox = ({
  mixed,
  ...props
}: ChoiceProps & { mixed?: boolean }) => (
  <Choice type="checkbox" kind="checkbox" mixed={mixed} {...props} />
);
export const Radio = (props: ChoiceProps) => (
  <Choice type="radio" kind="radio" {...props} />
);
export const Switch = (props: ChoiceProps) => (
  <Choice type="checkbox" kind="switch" {...props} />
);

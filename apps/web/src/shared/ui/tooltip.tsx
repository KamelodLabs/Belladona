import { useId, useState, type ReactNode } from "react";

/**
 * Shows after a short delay on hover and at once on keyboard focus; the delay
 * and the states live in the stylesheet. Never holds essential information.
 */
export function Tooltip({
  text,
  children,
}: {
  text: string;
  children: (props: { "aria-describedby": string }) => ReactNode;
}) {
  const id = useId();
  const [dismissed, set] = useState(false);
  return (
    <span
      className="ui-tooltip-anchor"
      data-dismissed={dismissed || undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape") set(true);
      }}
      onPointerLeave={() => set(false)}
      onBlur={() => set(false)}
    >
      {children({ "aria-describedby": id })}
      <span role="tooltip" id={id} className="ui-tooltip">
        {text}
      </span>
    </span>
  );
}

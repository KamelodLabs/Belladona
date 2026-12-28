import { Check, CircleAlert, CircleDashed, CircleX } from "lucide-react";
import type { MachineChecks as Checks } from "../../contracts";
import { checkRows } from "./labels";

const icons = {
  passed: Check,
  partial: CircleAlert,
  failed: CircleX,
  not_checked: CircleDashed,
};

/** What the machine found. It never stands for a person's verification. */
export function MachineChecks({
  checks,
  authority,
  hint,
}: {
  checks: Checks;
  authority?: boolean;
  /** Added to the heading, such as that it replaces no verification. */
  hint?: string;
}) {
  return (
    <div className="checks">
      <b>Comprobaciones automáticas{hint && " · " + hint}</b>
      <ul>
        {checkRows(checks, authority).map(({ key, name, result, value }) => {
          const Icon = icons[result];
          return (
            <li key={key} data-result={result} data-check={key}>
              <Icon aria-hidden="true" />
              <span>{name}</span>
              <span>{value}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

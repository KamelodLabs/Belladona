import { Check } from "lucide-react";
import type { Citation, HumanState } from "../../contracts";
import { Button, Menu, MenuItem, StatusChip } from "@/shared/ui";
import { review } from "./rules";

const states = [
  ["unverified", "unverified", "Sin verificar"],
  ["verified", "verified", "Verificada"],
  ["needs_review", "review", "Por revisar"],
  ["problem", "issue", "Problema"],
] as const;

/** Only a person writes it: `by` is who is looking at the screen. */
export type Reviewer = {
  by: string;
  onReview: (citation: Citation, human: HumanState) => void;
};

const who = (human: HumanState) =>
  human.state === "unverified"
    ? undefined
    : human.by +
      " · " +
      new Date(human.at).toLocaleString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

export function change(
  citation: Citation,
  state: HumanState["state"],
  { by, onReview }: Reviewer,
  found = true,
) {
  const actor = { type: "member", id: by } as const;
  const human = review(citation, state, actor, Date.now(), undefined, found);
  if (human) onReview(citation, human);
}

export const canVerify = (citation: Citation, { by }: Reviewer, found = true) =>
  !!review(
    citation,
    "verified",
    { type: "member", id: by },
    0,
    undefined,
    found,
  );

/** The person's state as a chip; where it can change, the chip is a menu. */
export function HumanChip({
  citation,
  reviewer,
  found,
}: {
  citation: Citation;
  reviewer?: Reviewer;
  found?: boolean;
}) {
  const { state } = citation.human;
  const status = states.find(([s]) => s === state)![1];
  const title = who(citation.human);
  if (!reviewer) return <StatusChip status={status} title={title} />;
  return (
    <Menu
      label="Tu revisión"
      trigger={(props) => (
        <StatusChip status={status} title={title} {...props} />
      )}
    >
      {states.map(([value, , label]) => (
        <MenuItem
          key={value}
          selection="radio"
          checked={value === state}
          disabled={
            value === "verified" && !canVerify(citation, reviewer, found)
          }
          onClick={() => change(citation, value, reviewer, found)}
        >
          {label}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** Absent once verified, or while something keeps it from being verified. */
export function VerifyButton({
  citation,
  reviewer,
  size = "compact",
  variant,
  found,
}: {
  citation: Citation;
  reviewer?: Reviewer;
  size?: "compact" | "large";
  variant?: "primary";
  found?: boolean;
}) {
  if (
    !reviewer ||
    citation.human.state === "verified" ||
    !canVerify(citation, reviewer, found)
  )
    return null;
  return (
    <Button
      size={size}
      variant={variant}
      icon={Check}
      onClick={() => change(citation, "verified", reviewer, found)}
    >
      Marcar verificada
    </Button>
  );
}

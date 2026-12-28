import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Eye,
  Info,
  Lock,
  OctagonX,
  PencilLine,
  Unlink,
  Users,
} from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

const statuses = {
  unverified: ["Sin verificar", CircleDashed],
  verified: ["Verificada", CircleCheck],
  review: ["Por revisar", CircleAlert],
  issue: ["Problema", OctagonX],
  info: ["Info", Info],
  "no-source": ["Sin fuente", Unlink],
} as const;
export type Status = keyof typeof statuses;

export function StatusChip({
  status,
  label,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  status: Status;
  label?: string;
}) {
  const [text, Icon] = statuses[status];
  // A chip that acts, or opens a menu, is a button.
  const acts = !!(props.onClick || props.popoverTarget);
  const Tag = acts ? "button" : "span";
  return (
    <Tag
      {...props}
      {...(acts && { type: "button" as const })}
      className="ui-status"
      data-status={status}
    >
      <Icon aria-hidden="true" />
      {label ?? text}
    </Tag>
  );
}

const documentStatuses = {
  draft: ["Borrador", "Borrador", PencilLine],
  review: ["En revisión", "En revisión", Eye],
  final: ["Final", "Final", Lock],
  shared: ["Compartido con cliente", "Con cliente", Users],
} as const;

export function DocumentStatus({
  status,
  short,
}: {
  status: keyof typeof documentStatuses;
  short?: boolean;
}) {
  const [full, brief, Icon] = documentStatuses[status];
  return (
    <span className="ui-doc-status" data-status={status}>
      <Icon aria-hidden="true" />
      {short && brief !== full ? (
        <>
          <span aria-hidden="true">{brief}</span>
          <span className="visually-hidden">{full}</span>
        </>
      ) : (
        full
      )}
    </span>
  );
}

export function Tag({ children, info }: { children: string; info?: boolean }) {
  return (
    <span className="ui-tag" data-info={info || undefined}>
      {children}
    </span>
  );
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((word) => /^[\p{L}\p{N}]/u.test(word))
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function Avatar({
  name,
  large,
  decorative,
}: {
  name: string;
  large?: boolean;
  decorative?: boolean;
}) {
  return (
    <span
      className="ui-avatar"
      data-large={large || undefined}
      {...(decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": name, title: name })}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarGroup({ names }: { names: string[] }) {
  const rest = names.length - 3;
  return (
    <span className="ui-avatars">
      {names.slice(0, 3).map((name) => (
        <Avatar key={name} name={name} />
      ))}
      {rest > 0 && (
        <span
          className="ui-avatar"
          role="img"
          aria-label={names.slice(3).join(", ")}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}

export function CounterTile({
  count,
  status,
  pressed,
  onClick,
}: {
  count: number;
  status: Status;
  pressed: boolean;
  onClick: () => void;
}) {
  const [text, Icon] = statuses[status];
  return (
    <button
      type="button"
      className="ui-counter"
      data-status={status}
      aria-pressed={pressed}
      aria-label={`${count} ${text.toLowerCase()}`}
      onClick={onClick}
    >
      <b>{count}</b>
      <span>
        <Icon aria-hidden="true" />
        {text}
      </span>
    </button>
  );
}

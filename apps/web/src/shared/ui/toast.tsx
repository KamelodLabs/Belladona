import { CircleCheck, CircleX, Info, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button, IconButton } from "./button";

export const toastDuration = 10_000;
const icons = { neutral: Info, success: CircleCheck, error: CircleX };

/** Keeps the last truthy value around while it animates out. */
export function useRetained<T>(value: T, ms: number) {
  const [kept, set] = useState(value);
  if (value && value !== kept) set(value);
  useEffect(() => {
    if (value) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => set(value), calm ? 0 : ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return value || kept;
}

export function ToastCard({
  tone = "neutral",
  action,
  onClose,
  children,
}: {
  tone?: keyof typeof icons;
  action?: { label: string; run: () => void };
  onClose: () => void;
  children: ReactNode;
}) {
  const Icon = icons[tone];
  return (
    <div className="ui-toast-card" data-tone={tone}>
      <Icon aria-hidden="true" />
      <span className="ui-toast-text">{children}</span>
      {action && (
        <Button variant="link" size="compact" onClick={action.run}>
          {action.label}
        </Button>
      )}
      <IconButton
        label="Cerrar aviso"
        icon={X}
        size="compact"
        className="ui-toast-close"
        onClick={onClose}
      />
    </div>
  );
}

/**
 * Never takes the focus. Leaves by itself unless it offers a retry, and waits
 * while the pointer or the focus is on it.
 */
export function Toast({
  text,
  tone,
  action,
  onClose,
}: {
  text: string;
  tone?: keyof typeof icons;
  action?: { label: string; run: () => void };
  onClose: () => void;
}) {
  const kept = useRetained(text, 120);
  const [hovered, hover] = useState(false);
  const [focused, focus] = useState(false);
  const stays = !text || hovered || focused || tone === "error";
  useEffect(() => {
    if (stays) return;
    const t = setTimeout(onClose, toastDuration);
    return () => clearTimeout(t);
    // ponytail: the same text twice in a row does not restart the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, stays]);
  if (!kept) return null;
  return (
    <div
      className="toast ui-toast"
      role="status"
      data-open={!!text}
      onPointerEnter={() => hover(true)}
      onPointerLeave={() => hover(false)}
      onFocus={() => focus(true)}
      onBlur={() => focus(false)}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onClose();
      }}
    >
      <ToastCard tone={tone} action={action} onClose={onClose}>
        {kept}
      </ToastCard>
    </div>
  );
}

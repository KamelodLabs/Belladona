import { useId, type ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";
import { Btn } from "./ui";

export function EditorMenu({
  triggerClass,
  title,
  children,
  search = false,
  icon,
  onClose,
}: {
  triggerClass?: string;
  title: string;
  children: ReactNode;
  search?: boolean;
  icon?: ReactNode;
  onClose?: () => void;
}) {
  const id = useId();
  return (
    <>
      <Btn
        className={triggerClass}
        popoverTarget={id}
        label={title}
        onClick={(e) => {
          const popup = document.getElementById(id)!;
          const anchor = e.currentTarget.getBoundingClientRect();
          const below = anchor.top < window.innerHeight / 2;
          popup.style.top = below ? anchor.bottom + 5 + "px" : "auto";
          popup.style.bottom = below
            ? "auto"
            : window.innerHeight - anchor.top + 5 + "px";
          popup.style.maxHeight =
            Math.min(
              window.innerHeight * 0.6,
              (below ? window.innerHeight - anchor.bottom : anchor.top) - 13,
            ) + "px";
          popup.style.left =
            Math.max(8, Math.min(anchor.left, window.innerWidth - 328)) + "px";
        }}
      >
        {icon ||
          (search ? (
            <Search />
          ) : (
            <>
              {title}
              <ChevronDown size={12} />
            </>
          ))}
      </Btn>
      <div
        id={id}
        role="group"
        aria-label={title}
        popover="auto"
        className="editorMenu"
        onToggle={(e) => {
          const popup = e.currentTarget;
          if (popup.matches(":popover-open")) {
            // Native toggle is queued. The user or a nested picker may
            // already have focused a control by the time it arrives.
            if (popup.contains(document.activeElement)) return;
            popup.scrollTop = 0;
            const cell = popup.querySelector<HTMLButtonElement>(
              ".sizeGrid button[tabindex='0']",
            );
            if (cell) return cell.focus({ preventScroll: true });
            Array.from(
              popup.querySelectorAll<HTMLElement>(
                "button:not(:disabled),input,select:not(:disabled),summary",
              ),
            )
              .find((node) => node.checkVisibility())
              ?.focus({ preventScroll: true });
          } else {
            popup.querySelectorAll("details").forEach((details) => {
              details.open = false;
            });
            onClose?.();
          }
        }}
        onClick={(e) => {
          if (
            !search &&
            (e.target as Element).closest("button:not([data-keep])") &&
            e.currentTarget.matches(":popover-open")
          )
            e.currentTarget.hidePopover();
        }}
        onChange={(e) => {
          if (e.target instanceof HTMLSelectElement)
            e.currentTarget.hidePopover();
        }}
      >
        {children}
      </div>
    </>
  );
}

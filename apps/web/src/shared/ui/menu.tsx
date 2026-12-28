import { Check, type LucideIcon } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export function MenuItem({
  icon: Icon,
  shortcut,
  checked,
  selection,
  destructive,
  state,
  children,
  onClick,
  className = "",
  ...props
}: ComponentProps<"button"> & {
  icon?: LucideIcon;
  shortcut?: string;
  checked?: boolean;
  /** Set for a choice; a plain item is an action and closes the menu. */
  selection?: "checkbox" | "radio";
  destructive?: boolean;
  state?: "hover" | "focus";
}) {
  const Mark = checked ? Check : Icon;
  return (
    <button
      type="button"
      role={selection ? "menuitem" + selection : "menuitem"}
      aria-checked={selection ? !!checked : undefined}
      tabIndex={-1}
      {...props}
      className={`ui-menu-item ${destructive ? "ui-destructive" : ""} ${className}`}
      data-state={state}
      onClick={(e) => {
        onClick?.(e);
        // Several values can be checked, so a checkbox keeps the menu open.
        if (selection !== "checkbox")
          e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
      }}
    >
      {Mark ? <Mark aria-hidden="true" /> : selection && <span />}
      <span className="ui-menu-text">{children}</span>
      {shortcut && <span className="ui-shortcut">{shortcut}</span>}
    </button>
  );
}

const itemsOf = (menu: Element) =>
  [...menu.querySelectorAll<HTMLElement>("[role^=menuitem]")].filter(
    // An item a narrow screen keeps cannot take focus on a wide one.
    (item) => !item.matches(":disabled") && item.checkVisibility(),
  );

/** Arrows, Home, End and first letter move inside a menu. */
export function moveInMenu(e: KeyboardEvent<HTMLElement>) {
  if (e.key === "Tab") {
    if (e.currentTarget.popover) e.currentTarget.hidePopover();
    return;
  }
  const items = itemsOf(e.currentTarget);
  const at = items.indexOf(document.activeElement as HTMLElement);
  const step: Record<string, number> = {
    ArrowDown: at + 1,
    ArrowUp: at - 1,
    Home: 0,
    End: -1,
  };
  let next = e.key in step ? items.at(step[e.key]! % items.length) : undefined;
  if (e.key.length === 1 && e.key !== " ")
    next = [...items.slice(at + 1), ...items].find((item) =>
      item.textContent?.trim().toLowerCase().startsWith(e.key.toLowerCase()),
    );
  if (!next) return;
  e.preventDefault();
  next.focus();
}

function place(trigger: HTMLElement, menu: HTMLElement, end?: boolean) {
  const t = trigger.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = menu;
  const below = t.bottom + 4;
  const left = end ? t.right - width : t.left;
  menu.style.left = Math.max(8, Math.min(left, innerWidth - width - 8)) + "px";
  menu.style.top =
    (below + height > innerHeight && t.top > height + 4
      ? t.top - height - 4
      : below) + "px";
}

/**
 * A menu on the native popover: the browser closes it on Esc and on a click
 * outside, only the top one, and gives the focus back to its trigger.
 */
export function Menu({
  label,
  trigger,
  children,
  align,
}: {
  /** `end` lines the menu up with the trigger's right edge. */
  align?: "end";
  label: string;
  trigger: (props: Record<string, unknown>, open: boolean) => ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const [open, set] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const opener = () =>
    document.querySelector<HTMLElement>(`[popovertarget="${id}"]`)!;
  useEffect(() => {
    if (!open) return;
    const follow = () => place(opener(), menu.current!, align === "end");
    follow();
    itemsOf(menu.current!)[0]?.focus({ preventScroll: true });
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
    // `opener` only reads the id, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <>
      {trigger(
        {
          popoverTarget: id,
          "aria-haspopup": "menu",
          "aria-expanded": open,
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key !== "ArrowDown") return;
            e.preventDefault();
            document.getElementById(id)!.showPopover();
          },
        },
        open,
      )}
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className="ui-menu"
        onKeyDown={moveInMenu}
        onToggle={(e) => {
          set(e.newState === "open");
          // A click on nothing focusable leaves the focus nowhere.
          if (
            e.newState === "closed" &&
            document.activeElement === document.body
          )
            opener().focus({ preventScroll: true });
        }}
      >
        {children}
      </div>
    </>
  );
}

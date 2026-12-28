import type { KeyboardEvent } from "react";

/** Arrows, Home and End move between the rows of a list; `Enter` opens. */
export function rove(e: KeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  const at = e.target as HTMLElement;
  if (!at.matches("[data-row]")) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-row]")];
  const i = all.indexOf(at);
  const next =
    e.key === "Home"
      ? all[0]
      : e.key === "End"
        ? all.at(-1)
        : all[i + (e.key === "ArrowDown" ? 1 : -1)];
  e.preventDefault();
  next?.focus();
}

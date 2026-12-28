/** Which money dialog is open. Any screen may ask; one place draws it. */
import { useSyncExternalStore } from "react";

export type Ask =
  | { kind: "reset"; runId?: string }
  | { kind: "plan"; planId: string }
  | { kind: "annual" | "cancel" | "activate" | "card" };

let current: Ask | undefined;
const listeners = new Set<() => void>();

export function openUsage(ask?: Ask) {
  current = ask;
  listeners.forEach((run) => run());
}

export const useAsked = () =>
  useSyncExternalStore(
    (run) => {
      listeners.add(run);
      return () => void listeners.delete(run);
    },
    () => current,
    () => undefined,
  );

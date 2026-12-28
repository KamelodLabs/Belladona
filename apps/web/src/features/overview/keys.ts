import { mayWrite } from "./model";

/** The global keys of frame P203S. */
const field =
  "input, textarea, select, [contenteditable]:not([contenteditable=false])";
const alt: Record<string, "conversation" | "upload" | "deadline"> = {
  KeyN: "conversation",
  KeyU: "upload",
  KeyP: "deadline",
};

export function globalKey(e: KeyboardEvent) {
  const command = e.ctrlKey || e.metaKey;
  if (e.code === "KeyK" && command && !e.altKey && !e.shiftKey)
    return "palette" as const;
  // With ⌥ the key types another character, so the physical key decides.
  if (!e.altKey || command || e.shiftKey) return;
  if ((e.target as Element | null)?.closest?.(field)) return;
  return alt[e.code];
}

/** A guest only searches; whoever cannot write neither uploads nor adds deadlines. */
export function allowedKey(
  action: NonNullable<ReturnType<typeof globalKey>>,
  who: { guest?: string; role?: string; external?: string },
) {
  if (who.guest) return action === "palette";
  return mayWrite(who) || !["upload", "deadline"].includes(action);
}

const onMac = () =>
  typeof navigator !== "undefined" &&
  /Mac|iP(hone|ad)/.test(navigator.platform);

export const keyLabel = (label: string, mac = onMac()) =>
  mac ? label.replace("Ctrl", "⌘").replace("Alt", "⌥") : label;

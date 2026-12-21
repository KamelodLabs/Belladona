import { useEffect, useState, type RefObject } from "react";
import { Btn } from "./ui";

// One mode system: write, review or read. Review covers comments,
// suggestions, tracked changes and comparison.
export const modes = ["Redactar", "Revisar", "Leer"] as const;
export type Mode = (typeof modes)[number];

export function ModeSwitch({
  mode,
  set,
  locked,
}: {
  mode: Mode;
  set: (m: Mode) => void;
  locked: boolean;
}) {
  return (
    <div className="segmented modeSwitch" role="group" aria-label="Modo">
      {modes.map((m) => (
        <Btn
          key={m}
          aria-pressed={mode === m}
          disabled={locked && m !== "Leer"}
          onClick={() => set(m)}
        >
          {m}
        </Btn>
      ))}
    </div>
  );
}

// The inspector tabs. "Formato" is only offered while writing.
export const inspectorTabs = [
  "Formato",
  "Comentarios",
  "Datos",
  "Fuentes",
  "Versiones",
  "Entrega",
] as const;

export function useMedia(query: string) {
  const [matches, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const sync = () => set(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [query]);
  return matches;
}

// Publishes the on-screen keyboard height as --keyboard so the selection
// toolbar can sit just above it on phones.
export function useKeyboardInset(target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const node = target.current;
    if (!viewport || !node) return;
    const sync = () =>
      node.style.setProperty(
        "--keyboard",
        Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) +
          "px",
      );
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
    };
  }, [target]);
}

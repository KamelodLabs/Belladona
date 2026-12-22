import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { fold } from "./model";

export type Command = {
  id: string;
  label: string;
  group: string;
  keywords?: string;
  shortcut?: string;
  disabled?: boolean;
  run: () => void;
};

// Every typed word must appear in the label, group or keywords. Matches at the
// start of the label come first; otherwise the original order is kept.
export function filterCommands(commands: Command[], query: string) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const rank = (c: Command) =>
    words.length && fold(c.label).startsWith(words[0]) ? 0 : 1;
  return commands
    .filter((c) => {
      if (c.disabled) return false;
      const haystack = fold(c.label + " " + c.group + " " + (c.keywords ?? ""));
      return words.every((w) => haystack.includes(w));
    })
    .map((c, i) => ({ c, i }))
    .sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i)
    .map(({ c }) => c);
}

export function CommandPalette({
  commands,
  open,
  close,
}: {
  commands: () => Command[];
  open: boolean;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const found = filterCommands(open ? commands() : [], query);
  const active = Math.min(index, found.length - 1);
  useEffect(() => {
    const el = dialog.current!;
    if (open && !el.open) {
      setQuery("");
      setIndex(0);
      el.showModal();
      input.current?.focus();
    } else if (!open && el.open) el.close();
  }, [open]);
  useEffect(() => {
    dialog.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [active, query]);
  function choose(command?: Command) {
    if (!command) return;
    close();
    // Let the dialog hand focus back to the editor before the command runs.
    requestAnimationFrame(command.run);
  }
  return (
    <dialog
      ref={dialog}
      className="commandPalette"
      aria-label="Paleta de comandos"
      onClose={close}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className="commandInput">
        <Search aria-hidden="true" />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label="Buscar una acción"
          aria-expanded="true"
          aria-controls="command-list"
          aria-activedescendant={
            found[active] ? "command-" + found[active].id : undefined
          }
          autoComplete="off"
          placeholder="Buscar una acción del documento"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              if (found.length)
                setIndex((active + step + found.length) % found.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(found[active]);
            }
          }}
        />
      </div>
      <div id="command-list" role="listbox" aria-label="Acciones">
        {!found.length && <p>Sin coincidencias. Prueba otra palabra.</p>}
        {found.map((c, i) => {
          const heading = c.group !== found[i - 1]?.group && c.group;
          return (
            <div key={c.id} role="presentation">
              {heading && <small aria-hidden="true">{heading}</small>}
              <div
                id={"command-" + c.id}
                role="option"
                aria-selected={i === active}
                onPointerMove={() => setIndex(i)}
                onClick={() => choose(c)}
              >
                <span>{c.label}</span>
                {c.shortcut && <kbd>{c.shortcut}</kbd>}
              </div>
            </div>
          );
        })}
      </div>
    </dialog>
  );
}

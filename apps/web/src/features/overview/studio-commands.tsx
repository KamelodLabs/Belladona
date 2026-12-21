import {
  type RefObject,
  useImperativeHandle,
  useEffect,
  useRef,
  useState,
} from "react";
import { Search, CornerDownLeft, X } from "lucide-react";
import { fold } from "./model";
import { Btn } from "./ui";

type Entry = { label: string; run: () => void };
export function StudioCommands({
  opener,
  actions,
  sections,
}: {
  opener: RefObject<(() => void) | null>;
  actions: Entry[];
  sections: Entry[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [index, choose] = useState(0);
  const [visible, setVisible] = useState(false);
  const terms = fold(query.trim()).split(/\s+/);
  const rows = (visible ? [...actions, ...sections] : []).filter((row) =>
    terms.every((term) => fold(row.label).includes(term)),
  );
  function open() {
    if (document.querySelector("dialog[open],:popover-open")) return;
    setVisible(true);
    setQuery("");
    choose(0);
    dialog.current?.showModal();
    input.current?.focus();
  }
  useImperativeHandle(opener, () => open, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !e.isComposing &&
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    dialog.current
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [index, query]);
  function execute(row: Entry) {
    dialog.current?.close();
    row.run();
  }
  return (
    <>
      <Btn
        className="commandTrigger"
        label="Buscar comandos y cláusulas"
        aria-keyshortcuts="Control+Shift+K Meta+Shift+K"
        onClick={open}
      >
        <Search />
        <span>Comandos</span>
        <kbd>⇧ K</kbd>
      </Btn>
      <dialog
        ref={dialog}
        onClose={() => setVisible(false)}
        className="studioCommands"
        aria-label="Comandos del documento"
      >
        <div className="commandQuery">
          <Search />
          <input
            ref={input}
            role="combobox"
            aria-label="Acción o cláusula"
            aria-expanded="true"
            aria-controls="commandResults"
            aria-activedescendant={rows[index] ? "action-" + index : undefined}
            placeholder="Busca una acción o una cláusula…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              choose(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || !rows.length) return;
              if (e.key === "Enter" && rows[index]) {
                e.preventDefault();
                execute(rows[index]);
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                choose(
                  (index + (e.key === "ArrowDown" ? 1 : -1) + rows.length) %
                    rows.length,
                );
              }
            }}
          />
          <Btn label="Cerrar comandos" onClick={() => dialog.current?.close()}>
            <X />
          </Btn>
        </div>
        <div role="listbox" id="commandResults" aria-label="Resultados">
          {rows.map((row, i) => (
            <button
              key={i}
              id={"action-" + i}
              role="option"
              tabIndex={-1}
              aria-selected={i === index}
              onClick={() => execute(row)}
            >
              <small>{actions.includes(row) ? "Acción" : "Sección"}</small>
              <span>{row.label}</span>
              <CornerDownLeft />
            </button>
          ))}
        </div>
        {!rows.length && (
          <p role="status">No hay coincidencias. Prueba otra palabra.</p>
        )}
      </dialog>
    </>
  );
}

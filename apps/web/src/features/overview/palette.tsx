import { mayWrite } from "./model";
import {
  BookOpen,
  Briefcase,
  CalendarPlus,
  ChevronRight,
  FileText,
  MessageCircle,
  Search,
  Table2,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { EmptyState, KeyHint } from "@/shared/ui";
import { ask, newConversation, newDeadline, uploadDocuments } from "./commands";
import { keyLabel } from "./keys";
import { search, type Result } from "./search";
import { go, useApp } from "./store";

const icons: Partial<Record<Result["kind"], LucideIcon>> = {
  case: Briefcase,
  doc: FileText,
  guide: BookOpen,
  review: Table2,
};

type Row = {
  id: string;
  group: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
  meta?: string;
  detail?: string;
  passage?: Result["passage"];
};

/** The results and, without words, the actions; the agent comes last. */
function useRows(query: string, phone: boolean) {
  const { db, p } = useApp();
  const text = query.trim();
  const found = search(db, text);
  // The phone page lists matters before documents.
  if (phone)
    found.sort(
      (a, b) =>
        Number(b.label === "Expedientes") - Number(a.label === "Expedientes"),
    );
  const rows: Row[] = found.flatMap((group) =>
    group.results.map((r) => ({
      ...r,
      group: group.label,
      icon: icons[r.kind] ?? FileText,
      run: () => go(r.href),
    })),
  );
  const action = (
    label: string,
    icon: LucideIcon,
    meta: string,
    run: () => void,
  ) => ({ id: label, group: "Acciones", label, icon, meta, run });
  // A guest has no actions and no agent: search only finds what was shared.
  if (p.guest) return rows;
  if (!text && !phone)
    rows.push(
      action(
        "Nueva conversación",
        MessageCircle,
        keyLabel("Alt N"),
        newConversation,
      ),
      ...(!mayWrite(p)
        ? []
        : [
            action(
              "Subir documentos",
              Upload,
              keyLabel("Alt U"),
              uploadDocuments,
            ),
            action("Nuevo plazo", CalendarPlus, keyLabel("Alt P"), newDeadline),
          ]),
    );
  if (!phone || (text && rows.length))
    rows.push({
      id: "ask",
      group: "Agente",
      label: `Preguntar al agente: «${text || "…"}»`,
      icon: MessageCircle,
      meta: phone ? undefined : keyLabel("Ctrl Enter"),
      run: () => ask(text),
    });
  return rows;
}

function useList(rows: Row[], query: string, close: () => void) {
  const [index, setIndex] = useState(0);
  const active = Math.min(index, rows.length - 1);
  const choose = (row?: Row) => {
    if (!row) return;
    close();
    // The layer hands the focus back before the action runs.
    requestAnimationFrame(row.run);
  };
  function onKeyDown(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      if (rows.length) setIndex((active + step + rows.length) % rows.length);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setIndex(e.key === "Home" ? 0 : rows.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const agent = e.ctrlKey || e.metaKey;
      choose(agent ? rows.find((r) => r.id === "ask") : rows[active]);
    }
  }
  return {
    active,
    choose,
    setIndex,
    combobox: {
      role: "combobox",
      "aria-label": "Buscar o ir a",
      "aria-expanded": true,
      "aria-controls": "app-results",
      "aria-activedescendant": rows[active]
        ? "app-result-" + active
        : undefined,
      autoComplete: "off",
      value: query,
      onKeyDown,
    },
  };
}

function Results({
  rows,
  list,
  phone,
}: {
  rows: Row[];
  list: ReturnType<typeof useList>;
  phone: boolean;
}) {
  return (
    <div id="app-results" role="listbox" aria-label="Resultados">
      {rows.map((row, i) => {
        const Icon = row.icon;
        const first = row.group !== rows[i - 1]?.group;
        const agent = row.id === "ask" && !phone;
        return (
          <div
            key={row.group + row.id}
            role="presentation"
            className={agent ? "appAsk" : undefined}
          >
            {first && !agent && <small aria-hidden="true">{row.group}</small>}
            <div
              id={"app-result-" + i}
              role="option"
              className="appResult"
              aria-selected={!phone && i === list.active}
              onPointerMove={() => list.setIndex(i)}
              onClick={() => list.choose(row)}
            >
              <Icon aria-hidden="true" />
              <span>
                <b>{row.label}</b>
                {phone
                  ? row.detail && <small>{row.detail}</small>
                  : row.passage && (
                      <small>
                        {row.passage[0]}
                        <mark>{row.passage[1]}</mark>
                        {row.passage[2]}
                      </small>
                    )}
              </span>
              {phone ? (
                <ChevronRight aria-hidden="true" />
              ) : (
                row.meta && <span className="appMeta">{row.meta}</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The command palette of the desktop: `Ctrl K` or the search trigger. */
export function Palette({ close }: { close: () => void }) {
  const { p } = useApp();
  const [query, setQuery] = useState("");
  const rows = useRows(query, false);
  const list = useList(rows, query, close);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    const origin = document.activeElement as HTMLElement | null;
    el.showModal();
    input.current!.focus();
    return () => {
      el.close();
      origin?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    dialog.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [list.active, query]);
  return (
    <dialog
      ref={dialog}
      className="appPalette"
      aria-label="Buscar o ir a"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className="appQuery">
        <Search aria-hidden="true" />
        <input
          ref={input}
          type="text"
          placeholder={p.guest ? "Buscar o ir a…" : "Buscar, ir o actuar…"}
          {...list.combobox}
          onChange={(e) => {
            setQuery(e.target.value);
            list.setIndex(0);
          }}
        />
        <KeyHint>Esc</KeyHint>
      </div>
      <Results rows={rows} list={list} phone={false} />
      <footer>
        <KeyHint>↑ ↓</KeyHint>
        <span>Moverse</span>
        <KeyHint>Enter</KeyHint>
        <span>Abrir</span>
        {!p.guest && (
          <>
            <KeyHint>{keyLabel("Ctrl Enter")}</KeyHint>
            <span>Preguntar al agente</span>
          </>
        )}
      </footer>
    </dialog>
  );
}

/** The phone has a search page instead of the palette. */
export function SearchPage({ close }: { close: () => void }) {
  const [query, setQuery] = useState("");
  const text = query.trim();
  const rows = useRows(query, true);
  const list = useList(text ? rows : [], query, close);
  const { p } = useApp();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current!.focus(), []);
  return (
    <section className="appSearch" aria-label="Buscar">
      <h1 className="visually-hidden">Buscar</h1>
      <div className="appSearchBar">
        <div className="appQuery">
          <Search aria-hidden="true" />
          <input
            ref={input}
            type="search"
            placeholder="Buscar o ir a…"
            {...list.combobox}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button type="button" onClick={close}>
          Cancelar
        </button>
      </div>
      {!text ? (
        <EmptyState
          icon={Search}
          title={
            p.guest ? "Busca en lo compartido" : "Busca en todo el despacho"
          }
        >
          {p.guest
            ? "Documentos compartidos contigo."
            : "Expedientes, documentos, revisiones y playbooks."}
        </EmptyState>
      ) : !rows.length ? (
        <EmptyState icon={Search} title="Sin resultados" variant="no-results">
          No hay coincidencias con «{text}» en lo que puedes ver.
        </EmptyState>
      ) : (
        <Results rows={rows} list={list} phone />
      )}
    </section>
  );
}

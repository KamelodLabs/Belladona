import {
  ArrowLeft,
  Bold,
  Braces,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Download,
  Ellipsis,
  Italic,
  List,
  ListOrdered,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRight,
  Users,
  X,
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import { Button, IconButton, Menu, MenuItem } from "../../shared/ui";
import type { OutlineEntry } from "./outline";

export const modes = ["Editar", "Sugerir", "Leer"] as const;
export type Mode = (typeof modes)[number];

export type SaveState = "saved" | "failed" | "readonly";
const saveText = {
  saved: "Guardado",
  failed: "Sin guardar",
  readonly: "Solo lectura",
};

export function EditorBar({
  back,
  crumb,
  title,
  version,
  versions,
  save,
  mode,
  setMode,
  locked,
  menu,
  panel,
  share,
  exportDocument,
}: {
  back: () => void;
  crumb: ReactNode;
  title: string;
  version: string;
  versions: () => void;
  save: SaveState;
  mode: Mode;
  setMode: (mode: Mode) => void;
  locked: boolean;
  menu: ReactNode;
  panel: { open: boolean; toggle: () => void; draft: boolean };
  share?: { disabled: boolean; run: () => void };
  exportDocument?: () => void;
}) {
  return (
    <header className="ed-bar">
      <IconButton label="Volver" icon={ArrowLeft} onClick={back} />
      <span className="ed-crumb">{crumb}</span>
      <ChevronRight className="ed-sep" aria-hidden="true" />
      <h1 title={title}>{title}</h1>
      <button
        type="button"
        className="ed-version"
        title="Versiones"
        onClick={versions}
      >
        {version}
        <ChevronDown aria-hidden="true" />
      </button>
      <span
        className="ed-saved"
        role="status"
        aria-label="Estado de guardado"
        data-state={save}
      >
        {save === "failed" ? (
          <CircleAlert aria-hidden="true" />
        ) : (
          save === "saved" && <Check aria-hidden="true" />
        )}
        {saveText[save]}
      </span>
      <div className="ed-modes" role="group" aria-label="Modo">
        {modes.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            disabled={locked && m !== "Leer"}
            onClick={() => setMode(m)}
          >
            {m}
          </button>
        ))}
      </div>
      <span className="ed-space" />
      <Menu
        align="end"
        label="Más opciones del documento"
        trigger={(props) => (
          <IconButton
            {...props}
            label="Más opciones del documento"
            icon={Ellipsis}
          />
        )}
      >
        {menu}
      </Menu>
      <IconButton
        label="Panel del documento"
        icon={PanelRight}
        className={"ed-panel-toggle" + (panel.draft ? " hasDraft" : "")}
        aria-pressed={panel.open}
        onClick={panel.toggle}
      />
      {share && (
        <Button icon={Users} disabled={share.disabled} onClick={share.run}>
          Compartir
        </Button>
      )}
      {exportDocument && (
        <Button icon={Download} onClick={exportDocument}>
          Exportar
        </Button>
      )}
    </header>
  );
}

export function Outline({
  entries,
  current,
  go,
  hide,
}: {
  entries: OutlineEntry[];
  current: number;
  go: (at: number) => void;
  hide: () => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  // The clause being written stays in sight in a long list.
  useEffect(() => {
    list.current
      ?.querySelector("[aria-current]")
      ?.scrollIntoView({ block: "nearest" });
  }, [current]);
  return (
    <aside className="ed-outline" aria-label="Esquema del documento">
      <div className="ed-outline-head">
        <h2>Cláusulas</h2>
        <IconButton
          label="Ocultar esquema"
          icon={PanelLeftClose}
          size="compact"
          onClick={hide}
        />
      </div>
      {!entries.length && <p>Escribe una cláusula para verla aquí.</p>}
      <ol className="mapList" ref={list}>
        {entries.map((e, i) => (
          <li key={e.at + ":" + i}>
            <button
              type="button"
              aria-current={i === current ? "location" : undefined}
              onClick={() => go(e.at)}
            >
              <span aria-hidden="true">{e.number}</span>
              {e.label}
            </button>
          </li>
        ))}
      </ol>
    </aside>
  );
}

export const ShowOutline = ({ show }: { show: () => void }) => (
  <IconButton
    label="Mostrar esquema"
    icon={PanelLeftOpen}
    className="ed-show-outline"
    onClick={show}
  />
);

const styles = [
  ["Cuerpo de cláusula", 0],
  ["Título de cláusula", 2],
  ["Título", 1],
  ["Subtítulo", 3],
] as const;

export function FormatBar({
  ed,
  insertField,
}: {
  ed: Editor;
  insertField: () => void;
}) {
  const current =
    styles.find(([, level]) =>
      level ? ed.isActive("heading", { level }) : !ed.isActive("heading"),
    ) ?? styles[0];
  const marks = [
    ["Negrita", Bold, "bold"],
    ["Cursiva", Italic, "italic"],
  ] as const;
  const lists = [
    ["Viñetas", List, "bulletList"],
    ["Numeración", ListOrdered, "orderedList"],
  ] as const;
  return (
    <div
      className="ed-format"
      role="group"
      aria-label="Herramientas de formato"
      // The text keeps its selection while a control is pressed.
      onMouseDown={(e) => {
        if ((e.target as Element).closest("button:not([popovertarget])"))
          e.preventDefault();
      }}
    >
      <Menu
        label="Estilo de párrafo"
        trigger={(props) => (
          <button type="button" className="ed-style" {...props}>
            {current[0]}
            <ChevronDown aria-hidden="true" />
          </button>
        )}
      >
        {styles.map(([label, level]) => (
          <MenuItem
            key={label}
            selection="radio"
            checked={label === current[0]}
            onClick={() =>
              level
                ? ed.chain().focus().setHeading({ level }).run()
                : ed.chain().focus().setParagraph().run()
            }
          >
            {label}
          </MenuItem>
        ))}
      </Menu>
      <span className="ed-rule" />
      {marks.map(([label, Icon, mark]) => (
        <IconButton
          key={mark}
          label={label}
          icon={Icon}
          size="compact"
          aria-pressed={ed.isActive(mark)}
          onClick={() => ed.chain().focus().toggleMark(mark).run()}
        />
      ))}
      <span className="ed-rule" />
      {lists.map(([label, Icon, list]) => (
        <IconButton
          key={list}
          label={label}
          icon={Icon}
          size="compact"
          aria-pressed={ed.isActive(list)}
          onClick={() => ed.chain().focus().toggleList(list, "listItem").run()}
        />
      ))}
      <span className="ed-rule" />
      <button type="button" className="ed-field" onClick={insertField}>
        <Braces aria-hidden="true" />
        Insertar campo
      </button>
    </div>
  );
}

/** The right panel: tabs, or one titled view with its way out. */
export function Panel({
  tabs,
  active,
  choose,
  close,
  children,
}: {
  tabs: { name: string; count?: number }[];
  active: string;
  choose: (name: string) => void;
  close: () => void;
  children: ReactNode;
}) {
  const tabbed = tabs.some((t) => t.name === active);
  return (
    <>
      <div className="ed-panel-head">
        {tabbed ? (
          <div
            className="ed-tabs inspectorTabs"
            role="tablist"
            aria-label="Secciones del panel"
            onKeyDown={(e) => {
              const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
              if (!step) return;
              e.preventDefault();
              const at = tabs.findIndex((t) => t.name === active);
              const next = tabs[(at + step + tabs.length) % tabs.length]!;
              choose(next.name);
              const list = e.currentTarget;
              requestAnimationFrame(() =>
                list
                  .querySelector<HTMLElement>('[aria-selected="true"]')
                  ?.focus(),
              );
            }}
          >
            {tabs.map((t) => (
              <button
                key={t.name}
                type="button"
                role="tab"
                aria-selected={t.name === active}
                tabIndex={t.name === active ? 0 : -1}
                data-count={t.count || undefined}
                onClick={() => choose(t.name)}
              >
                {t.name}
              </button>
            ))}
          </div>
        ) : (
          <h2>{active}</h2>
        )}
        <IconButton
          label="Cerrar panel"
          icon={X}
          size="compact"
          className={tabbed ? "ed-close-tabs" : ""}
          onClick={close}
        />
      </div>
      {children}
    </>
  );
}

import {
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Editor } from "@tiptap/react";
import {
  PanelTopOpen,
  PanelTopClose,
  Pin,
  FileCog,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Btn } from "./ui";
import { prefs } from "./store";
import { dimensions, outputPaper, type Paper } from "./paper";

const sections = ["Inicio", "Insertar", "Disposición", "Vista"] as const;
export type Section = (typeof sections)[number] | "Tabla";

export function useRibbon(editor: Editor | null, pinned: boolean) {
  const [temporary, expand] = useState(false);
  const [selected, choose] = useState<Section>("Inicio");
  const tabs: Section[] = [...sections];
  if (editor?.isActive("table")) tabs.push("Tabla");
  const active = tabs.includes(selected) ? selected : "Inicio";
  const open = !!editor && (pinned || temporary);
  useLayoutEffect(() => {
    if (open) editor.commands.scrollIntoView();
  }, [editor, open]);
  const focusTab = () =>
    document
      .querySelector<HTMLElement>('.ribbonTabs [aria-selected="true"]')
      ?.focus();
  function toggle() {
    if (pinned) prefs({ pinRibbon: "no" });
    expand(!open);
    if (open) editor?.view.focus();
    else requestAnimationFrame(focusTab);
  }
  useEffect(() => {
    if (!editor) return;
    function key(e: KeyboardEvent) {
      if (
        e.isComposing ||
        e.defaultPrevented ||
        document.querySelector("dialog[open],:popover-open")
      )
        return;
      if (e.ctrlKey && e.key === "F1") {
        e.preventDefault();
        toggle();
      } else if (
        e.key === "Escape" &&
        open &&
        (e.target as Element).closest(".ribbonNav,.ribbonFrame")
      ) {
        e.preventDefault();
        expand(false);
        editor?.view.focus();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const label = open
    ? "Contraer cinta de opciones"
    : "Expandir cinta de opciones";
  return {
    tab: open ? active : undefined,
    dismiss: () => expand(false),
    nav: (
      <div className="ribbonNav">
        {open && (
          <>
            <div
              className="ribbonTabs"
              role="tablist"
              aria-label="Cinta de opciones"
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  document
                    .querySelector<HTMLElement>(
                      ".ribbonPanel :is(button:not(:disabled),select)",
                    )
                    ?.focus();
                  return;
                }
                const i = tabs.indexOf(active);
                const index = (
                  {
                    ArrowLeft: i - 1,
                    ArrowRight: i + 1,
                    Home: 0,
                    End: tabs.length - 1,
                  } as Record<string, number>
                )[e.key];
                if (index === undefined) return;
                e.preventDefault();
                const next = (index + tabs.length) % tabs.length;
                choose(tabs[next]);
                e.currentTarget.querySelectorAll("button")[next].focus();
              }}
            >
              {tabs.map((tab) => (
                <Btn
                  role="tab"
                  key={tab}
                  id={"section-" + tab}
                  aria-selected={active === tab}
                  aria-controls={tab === active ? "ribbon-panel" : undefined}
                  tabIndex={tab === active ? 0 : -1}
                  onClick={() => choose(tab)}
                >
                  {tab}
                </Btn>
              ))}
            </div>
            <Btn
              label="Fijar cinta"
              title={
                pinned
                  ? "Desfijar cinta"
                  : "Mantener la cinta abierta al escribir"
              }
              aria-pressed={pinned}
              onClick={() => {
                expand(pinned);
                prefs({ pinRibbon: pinned ? "no" : "yes" });
              }}
            >
              <Pin />
            </Btn>
          </>
        )}
        <Btn
          label={label}
          title={label + " (Ctrl+F1)"}
          aria-keyshortcuts="Control+F1"
          aria-expanded={open}
          onClick={toggle}
        >
          {open ? <PanelTopClose /> : <PanelTopOpen />}
        </Btn>
      </div>
    ),
  };
}

export function RibbonPanel({
  tab,
  children,
}: {
  tab: Section;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ prev: false, next: false });
  useEffect(() => {
    const node = panel.current!;
    function measure() {
      setEdges({
        prev: node.scrollLeft > 1,
        next: node.scrollLeft + node.clientWidth < node.scrollWidth - 1,
      });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    node.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", measure);
    };
  }, []);
  function move(direction: number) {
    const node = panel.current!;
    node.scrollLeft += direction * node.clientWidth * 0.95;
  }
  return (
    <div className="ribbonFrame">
      <Btn
        label="Herramientas anteriores"
        disabled={!edges.prev}
        onClick={() => move(-1)}
      >
        <ChevronLeft />
      </Btn>
      <div
        className="ribbonPanel"
        id="ribbon-panel"
        role="tabpanel"
        aria-labelledby={"section-" + tab}
        ref={panel}
        onMouseDown={(e) => {
          if ((e.target as Element).closest("button:not([popovertarget])"))
            e.preventDefault();
        }}
      >
        {children}
      </div>
      <Btn
        label="Más herramientas"
        disabled={!edges.next}
        onClick={() => move(1)}
      >
        <ChevronRight />
      </Btn>
    </div>
  );
}

export function LayoutInfo({
  paper,
  configure,
  disabled,
}: {
  paper?: Paper;
  configure: () => void;
  disabled: boolean;
}) {
  const p = outputPaper(paper);
  const { width, height } = dimensions(p);
  return (
    <>
      <div className="ribbonGroup pageSummary">
        <Btn className="configButton" disabled={disabled} onClick={configure}>
          <FileCog />
          Configurar página
        </Btn>
        <div className="ribbonGroup">
          <b>
            {p.size} · {p.landscape ? "Horizontal" : "Vertical"}
          </b>
          {width} × {height} mm
        </div>
      </div>
      <div className="ribbonGroup">
        <b>Márgenes (cm)</b>Superior {p.top / 10} · Inferior {p.bottom / 10}
        <br />
        Izquierdo {p.left / 10} · Derecho {p.right / 10}
      </div>
      <div className="ribbonGroup">
        <b>Encabezado y pie</b>
        {p.header ? "Con encabezado" : "Sin encabezado"} ·{" "}
        {p.footer ? "Con pie" : "Sin pie"}
        <br />
        {p.numbering === "none" ? "Sin numeración" : "Páginas numeradas"}
      </div>
    </>
  );
}

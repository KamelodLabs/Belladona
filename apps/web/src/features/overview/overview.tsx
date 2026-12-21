"use client";
import { DocumentReader, isBinary } from "./reader";

import { Orb, Scheduler } from "./agent";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import {
  PanelLeft,
  Plus,
  MessageSquare,
  PanelsTopLeft,
  BriefcaseBusiness,
  Users,
  FolderOpen,
  CalendarDays,
  Table2,
  GitCompare,
  BookOpen,
  WandSparkles,
  Files,
  ListChecks,
  Workflow,
  Clock3,
  Settings2,
  Menu,
  X,
  Bell,
  ArrowRight,
  Search,
  FileText,
} from "lucide-react";
import {
  inspect,
  dismiss,
  visit,
  useStateDB,
  useApp,
  open,
  prefs,
  retry,
  toast,
  go,
} from "./store";
import { day, fold } from "./model";
import { Modal, A, Btn, Header, Results, Field, Rows, Question } from "./ui";
import { Assistant, Brand, Chat } from "./assistant";
import { Records, Library } from "./records";
import { Tools } from "./tools";
import { Portal } from "./sharing";
import { Dialog } from "./forms";
import { Calendar } from "./tasks";
import { Access, Settings } from "./settings";
const Studio = dynamic(() => import("./studio"), {
  loading: () => <p role="status">Preparando el editor…</p>,
});
const Reviews = dynamic(() => import("./review").then((m) => m.Reviews));
const Compare = dynamic(() => import("./review").then((m) => m.Compare));
const links: [string, string, typeof Menu][] = [
  ["assistant", "Agente", MessageSquare],
  ["studio", "Estudio", PanelsTopLeft],
  ["cases", "Expedientes", BriefcaseBusiness],
  ["clients", "Clientes", Users],
  ["library", "Biblioteca", FolderOpen],
  ["calendar", "Agenda", CalendarDays],
  ["reviews", "Revisión en tabla", Table2],
  ["compare", "Comparar versiones", GitCompare],
  ["guides", "Guías de revisión", BookOpen],
  ["tools", "Herramientas", WandSparkles],
  ["templates", "Plantillas", Files],
  ["forms", "Cuestionarios", ListChecks],
  ["flows", "Flujos de trabajo", Workflow],
  ["history", "Historial", Clock3],
];
function Route() {
  const { page, id, current, list, tab, sub, path, get } = useApp();
  const nested = get(tab);
  const folder = get(sub);
  const invalidNested =
    tab &&
    (() => {
      if (page === "cases") {
        if (
          ![
            "summary",
            "docs",
            "chats",
            "reviews",
            "tasks",
            "activity",
            "shared",
          ].includes(tab)
        )
          return true;
        return (
          sub &&
          (tab !== "docs" ||
            folder?.kind !== "folder" ||
            folder.trash ||
            folder.matter !== id)
        );
      }
      if (page === "compare")
        return (
          nested?.kind !== "doc" ||
          nested.trash ||
          (sub &&
            sub !== "-1" &&
            (!/^\d+$/.test(sub) || !current?.versions?.[Number(sub)]))
        );
      if (page === "reviews")
        return (
          id !== "new" ||
          sub ||
          !nested ||
          nested.trash ||
          !["case", "guide", "tool"].includes(nested.kind)
        );
      if (page === "assistant")
        return (
          sub ||
          (id === "new"
            ? !/^[a-f0-9-]{36}$/i.test(tab)
            : nested?.kind !== "tool" || nested.trash)
        );
      return true;
    })();
  if (
    invalidNested ||
    path.split("/").length > 5 ||
    path.includes("//") ||
    (id && ["history", "lab", "calendar"].includes(page)) ||
    (page === "compare" && id && (current?.kind !== "doc" || current.trash))
  )
    return (
      <section>
        <h1>Enlace incorrecto</h1>
        <A to="/">Volver al inicio</A>
      </section>
    );
  if (
    id &&
    current &&
    ((page === "studio" && !["doc", "case"].includes(current.kind)) ||
      (page === "clients" && current.kind !== "client") ||
      (page === "library" && current.kind !== "folder") ||
      (page === "cases" && current.kind !== "case") ||
      (["forms", "templates", "tools", "guides", "flows", "reviews"].includes(
        page,
      ) &&
        page !== current.kind + "s") ||
      (page === "assistant" && !["chat", "case"].includes(current.kind)))
  )
    return (
      <section>
        <h1>Enlace incorrecto</h1>
        <A to="/">Volver</A>
      </section>
    );
  if (
    id &&
    (!current || current.trash) &&
    !(id === "new" && ["reviews", "assistant"].includes(page)) &&
    [
      "assistant",
      "reviews",
      "library",
      "clients",
      "cases",
      "studio",
      "guides",
      "templates",
      "forms",
      "tools",
      "flows",
    ].includes(page)
  )
    return (
      <section>
        <h1>Registro no disponible</h1>
        <A to="/">Volver al inicio</A>
      </section>
    );
  switch (page) {
    case "assistant":
      return <Assistant />;
    case "studio":
      return <Studio />;
    case "cases":
    case "clients":
      return <Records />;
    case "library":
      return <Library />;
    case "calendar":
      return <Calendar />;
    case "reviews":
      return <Reviews />;
    case "compare":
      return <Compare />;
    case "guides":
    case "tools":
    case "templates":
    case "forms":
    case "flows":
      return <Tools />;
    case "settings":
      return <Settings />;
    case "history":
      return (
        <>
          <Header title="Historial" />
          <section>
            <Results />
          </section>
        </>
      );
    case "lab":
      return (
        <>
          <Header title="Galeeuz · KDL A2" />
          <section className="stack">
            <h2>Controles</h2>
            <div className="flex">
              <Btn
                className="primary"
                onClick={() => toast("Acción principal de prueba")}
              >
                Principal
              </Btn>
              <Btn
                className="outline"
                onClick={() => toast("Acción secundaria de prueba")}
              >
                Secundario
              </Btn>
              <Btn disabled>Desactivado</Btn>
              <span className="pill">Revisión</span>
              <Btn onClick={() => open("create")}>Diálogo</Btn>
            </div>
            <Field name="example" title="Campo de texto" />
            <Field
              name="select"
              title="Selector"
              options={["Visible", "Oculto"]}
            />
            <progress value={2} max={3} />
            <h2>Referencias documentales</h2>
            <Rows items={list("doc")} />
            <A to="/studio">
              Laboratorio de edición <ArrowRight />
            </A>
          </section>
        </>
      );
    default:
      return (
        <section>
          <h1>Página no encontrada</h1>
          <A to="/">Volver al inicio</A>
        </section>
      );
  }
}
function CommandPalette({ close: dismissPalette }: { close: () => void }) {
  const { list, get } = useApp();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  function close() {
    modal.current?.close();
    dismissPalette();
  }
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    input.current?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);
  useEffect(() => {
    modal.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [at, q]);
  const term = fold(q.trim());
  const navItems = links.map(([key, label, Icon]) => ({
    id: "nav-" + key,
    label,
    sub: "Ir a " + label,
    Icon,
    to: "/" + key,
  }));
  const records: {
    id: string;
    label: string;
    sub: string;
    Icon: typeof Menu;
    to: string;
  }[] = [];
  for (const d of list("case"))
    records.push({
      id: d.id,
      label: d.name,
      sub: ["Expediente", d.folio].filter(Boolean).join(" · "),
      Icon: BriefcaseBusiness,
      to: "/cases/" + d.id,
    });
  for (const d of list("client"))
    records.push({
      id: d.id,
      label: d.name,
      sub: "Cliente",
      Icon: Users,
      to: "/clients/" + d.id,
    });
  for (const d of list("doc"))
    if (!d.trash && d.type !== "agent-report")
      records.push({
        id: d.id,
        label: d.name,
        sub: ["Documento", get(d.matter)?.folio].filter(Boolean).join(" · "),
        Icon: FileText,
        to: "/studio/" + d.id,
      });
  for (const d of list("task"))
    if (d.status !== "Hecha")
      records.push({
        id: d.id,
        label: d.name,
        sub: ["Compromiso", get(d.matter)?.folio, d.date]
          .filter(Boolean)
          .join(" · "),
        Icon: CalendarDays,
        to: "/calendar",
      });
  const items = [...navItems, ...records]
    .filter((x) => !term || fold(x.label + " " + x.sub).includes(term))
    .slice(0, 14);
  function pick(i: number) {
    const item = items[i];
    if (!item) return;
    close();
    const target = get(item.id);
    if (target?.kind === "task") visit(target);
    else go(item.to);
  }
  return (
    <dialog
      ref={modal}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="palette"
      aria-modal="true"
      aria-label="Buscar y navegar"

      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          setAt((v) => Math.max(0, Math.min(items.length - 1, v + 1)));
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setAt((v) => Math.max(0, v - 1));
        } else if (e.key === "Enter") {
          e.preventDefault();
          pick(at);
        }
      }}
    >
      <div className="paletteInput">
        <Search />
        <input
          ref={input}
          role="combobox"
          aria-expanded="true"
          aria-controls="search-options"
          aria-activedescendant={
            items[at] ? "option-" + items[at].id : undefined
          }
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
          placeholder="Buscar expedientes, documentos o ir a…"
          aria-label="Buscar y navegar"
        />
      </div>
      <div
        id="search-options"
        className="paletteList"
        role="listbox"
        aria-label="Resultados"
      >
        {items.map((item, i) => {
          const Icon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              role="option"
              id={"option-" + item.id}
              tabIndex={-1}
              aria-selected={i === at}
              className="paletteItem"
              onMouseEnter={() => setAt(i)}
              onClick={() => pick(i)}
            >
              <span className="paletteIcon">
                <Icon />
              </span>
              <span>
                <b>{item.label}</b>
                <small>{item.sub}</small>
              </span>
            </button>
          );
        })}
        {!items.length && (
          <p className="paletteEmpty">Sin resultados para «{q}».</p>
        )}
      </div>
      <div className="paletteFoot">
        <kbd>↑</kbd>
        <kbd>↓</kbd>
        <span>moverse</span>
        <kbd>↵</kbd>
        <span>abrir</span>
        <kbd>esc</kbd>
        <span>cerrar</span>
      </div>
    </dialog>
  );
}
function ContextPanel() {
  const { panel } = useStateDB()!;
  const { get, list, p } = useApp();
  if (!panel) return null;
  const { kind, id, ids } = panel;
  const d = get(id);
  const matter = d?.kind === "case" ? d.id : d?.matter;
  const parent = get(d?.matter);
  const subject =
    parent?.name === d?.name.replace(/\.[^.]+$/, "")
      ? parent?.folio
      : parent?.name;
  const heading =
    kind === "ask"
      ? d
        ? "Consulta · " + d.name
        : ids?.length
          ? "Documentos seleccionados"
          : "Agente"
      : d?.name ||
        {
          history: "Historial",
          compare: "Comparar versiones",
        }[kind] ||
        "Detalle";
  return (
    <Modal key={kind + id} title={heading} exit={dismiss} drawer>
      {kind === "compare" ? (
        <Compare selection={ids || []} />
      ) : kind === "history" ? (
        <Results />
      ) : kind === "ask" || kind === "chat" ? (
        <Chat
          inline
          initial={matter}
          chat={d?.kind === "chat" ? d : undefined}
          initialIds={ids}
        />
      ) : (
        d && (
          <>
            <div className="flex">
              <Btn className="primary" onClick={() => visit(d)}>
                {kind === "doc"
                  ? isBinary(d) || p.role === "Lector"
                    ? "Abrir en Estudio"
                    : "Editar en Estudio"
                  : kind === "case"
                    ? "Abrir expediente"
                    : "Abrir cliente"}
              </Btn>
              {kind !== "client" && (
                <Btn
                  className="outline"
                  onClick={() =>
                    inspect("ask", id, kind === "doc" ? [d.id] : undefined)
                  }
                >
                  Consultar al asistente
                </Btn>
              )}
            </div>
            {kind === "doc" ? (
              <DocumentReader
                doc={d}
                caption={[d.status, subject].filter(Boolean).join(" · ")}
              />
            ) : (
              <>
                {" "}
                <small>
                  {[
                    d.folio,
                    d.tag,
                    d.status,
                    d.email,
                    d.phone,
                    get(d.client)?.name,
                    get(d.matter)?.name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
                <article className="excerpt">
                  {d.text || "Sin texto disponible"}
                </article>
              </>
            )}{" "}
            {kind === "case" && (
              <>
                <h3>Próximas tareas</h3>
                <Rows
                  items={list("task")
                    .filter((t) => t.matter === id && t.status !== "Hecha")
                    .sort((a, b) => a.date!.localeCompare(b.date!))}
                />
              </>
            )}
            {kind === "client" && (
              <>
                <h3>Expedientes</h3>
                <Rows items={list("case").filter((t) => t.client === id)} />
              </>
            )}
          </>
        )
      )}
    </Modal>
  );
}
function Workspace() {
  const { page, p, list, path, current } = useApp();
  const running = useStateDB()?.running || [];
  const [mobile, set] = useState(false),
    [alerts, show] = useState(false),
    [palette, setPalette] = useState(false);
  const group = ["reviews", "compare"].includes(page)
    ? "library"
    : ["templates", "flows", "forms", "guides"].includes(page)
      ? "tools"
      : page;
  const portal = page === "p";
  const firmLabel =
    p.firm + " · " + (p.role === "Lector" ? "Solo lectura" : "Demo");
  const [compactDesk, compact] = useState(true);
  const writing = page === "studio" && current?.kind === "doc";
  const tiny = writing ? compactDesk && !mobile : p.sidebar === "mini";
  useEffect(() => {
    document.documentElement.dataset.theme = p.theme;
    document.documentElement.dataset.density = p.density;
    document.title = portal
      ? "Portal · Galeeuz"
      : (links.find((x) => x[0] === page)?.[1] || "Estudio jurídico") +
        " · Galeeuz";
    function key(e: KeyboardEvent) {
      if (
        !portal &&
        !e.defaultPrevented &&
        !e.repeat &&
        !document.querySelector("dialog[open]") &&
        !(
          e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,[contenteditable=true]")
        ) &&
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "/"
      ) {
        e.preventDefault();
        setPalette((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        set(false);
        show(false);
        setPalette(false);
      }
    }
    function outside(e: PointerEvent) {
      if (
        !(e.target as Element).closest(".notices,[aria-label='Notificaciones']")
      )
        show(false);
    }
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", key);
    };
  }, [page, p.theme, p.density, portal]);
  if (portal)
    return /^\/p\/[^/]+$/.test(path) ? (
      <Portal key={path} />
    ) : (
      <main id="main-content" className="portal stack">
        <h1>Enlace inválido</h1>
        <p>Solicita un enlace nuevo al despacho.</p>
      </main>
    );
  if (
    [
      "login",
      "signup",
      "onboarding",
      "verify",
      "forgot",
      "reset",
      "sso",
      "confirm",
    ].includes(page)
  )
    return <Access />;
  const due = list("task").filter(
    (t) =>
      p.alerts !== "Desactivar" &&
      t.status !== "Hecha" &&
      t.date!.slice(0, 10) <= day(p.alerts === "Esta semana" ? 7 : 0),
  );
  const reports = list("doc")
    .filter((d) => d.type === "agent-report")
    .slice(0, 4);
  const deliveries = list("delivery").filter(
    (d) => p.delivery !== "No" && d.status === "Por revisar",
  );
  return (
    <div
      className={
        "shell " +
        (writing ? "writingShell " : "") +
        (tiny ? "mini " : "") +
        (mobile ? "opened" : "")
      }
    >
      {mobile && (
        <Btn
          label="Cerrar navegación"
          className="scrim"
          onClick={() => set(false)}
        />
      )}
      <aside
        className="sidebar"
        onClick={(e) => {
          if ((e.target as Element).closest("a")) set(false);
        }}
      >
        <div className="between brandrow">
          <A to="/" className="wordmark">
            <Brand />
            <span>Galeeuz</span>
          </A>
          <Btn
            label="Cambiar barra lateral"
            onClick={() => {
              set(false);
              if (writing) compact(!tiny);
              else prefs({ sidebar: tiny ? "full" : "mini" });
            }}
          >
            <PanelLeft />
          </Btn>
        </div>
        <Btn
          className="sidebarSearch"
          title="Buscar"
          aria-keyshortcuts="Control+/ Meta+/"
          onClick={() => {
            set(false);
            setPalette(true);
          }}
        >
          <Search />
          <span>Buscar</span>
          <kbd>Ctrl /</kbd>
        </Btn>
        <div className="navtop">
          <Btn
            className="primary"
            label="Crear nuevo"
            disabled={p.role === "Lector"}
            onClick={() => {
              set(false);
              open("create", {
                matter: current?.kind === "case" ? current.id : current?.matter,
                parent: current?.kind === "client" ? current.id : undefined,
              });
            }}
          >
            <Plus />
            <span>Crear nuevo</span>
          </Btn>
        </div>
        <nav>
          <small className="group">Trabajo</small>
          {links
            .filter((_, i) => i < 6)
            .map(([key, label, I]) => (
              <A
                key={key}
                to={"/" + key}
                className={page === key ? "active" : ""}
              >
                <I aria-label={label} />
                <span>{label}</span>
                {key === "calendar" && due.length > 0 && (
                  <small className="count">{due.length}</small>
                )}
              </A>
            ))}
          <small className="group">Revisión</small>
          {links
            .filter(([k]) => ["reviews", "compare"].includes(k))
            .map(([k, title, Icon]) => (
              <A key={k} to={"/" + k} className={page === k ? "active" : ""}>
                <Icon aria-label={title} />
                <span>{title}</span>
              </A>
            ))}
          {links
            .filter(([k]) => k === "tools")
            .map(([k, title, Icon]) => (
              <A key={k} to={"/" + k} className={page === k ? "active" : ""}>
                <Icon aria-label={title} />
                <span>{title}</span>
              </A>
            ))}
        </nav>
        <div className="account">
          <A to="/settings" className="grow">
            <b className="avatar">
              {p.name
                .split(" ")
                .map((x) => x[0])
                .join("")
                .slice(0, 2)}
            </b>
            <span className="clip" title={p.name}>
              {p.name}
              <small className="clip" title={firmLabel}>
                {firmLabel}
              </small>
            </span>
            <Settings2 />
          </A>
          <Btn
            label="Notificaciones"
            aria-expanded={alerts}
            onClick={() => {
              set(false);
              show(!alerts);
            }}
          >
            <Bell />
            {running.length > 0 && <small>{running.length}</small>}
          </Btn>
        </div>
      </aside>
      {alerts && (
        <div
          className="notices panel stack"
          onClick={(e) => {
            if ((e.target as Element).closest("a")) show(false);
          }}
        >
          <div className="between">
            <b>Notificaciones</b>
            <Btn label="Cerrar notificaciones" onClick={() => show(false)}>
              <X />
            </Btn>
          </div>
          {running.map(({ name, controller }, i) => (
            <div className="between" key={i}>
              <span className="clip">{name}</span>
              <Btn onClick={() => controller.abort()}>Detener objetivo</Btn>
            </div>
          ))}
          {reports.length > 0 && (
            <>
              <b>Entregas del agente</b>
              <Rows
                items={reports}
                onSelect={(d) => {
                  show(false);
                  inspect("doc", d.id);
                }}
              />
            </>
          )}
          {!running.length &&
            !reports.length &&
            !due.length &&
            !deliveries.length && <small>Estás al día.</small>}
          {due.length > 0 && (
            <Rows
              items={due}
              onSelect={(d) => {
                show(false);
                visit(d);
              }}
            />
          )}
          {deliveries.map((d) => (
            <A key={d.id} to={"/cases/" + d.matter + "/shared"}>
              {d.name} · entrega
            </A>
          ))}
        </div>
      )}
      <main id="main-content">
        {writing && (
          <Btn
            className="deskMenu"
            label="Menú del despacho"
            onClick={() => set(!mobile)}
          >
            <Menu />
          </Btn>
        )}
        <div className="mobile between">
          <Btn label="Abrir navegación" onClick={() => set(true)}>
            <Menu />
          </Btn>
          <b>Galeeuz</b>
          <div className="flex">
            <Btn label="Buscar" onClick={() => setPalette(true)}>
              <Search />
            </Btn>
            {!["assistant", "studio"].includes(page) && (
              <Btn
                label="Abrir agente"
                className="mobileAgent"
                onClick={() =>
                  inspect(
                    "ask",
                    current?.kind === "case" ? current.id : current?.matter,
                  )
                }
              >
                <Orb />
              </Btn>
            )}
            <Btn
              label="Crear"
              disabled={p.role === "Lector"}
              onClick={() =>
                open("create", {
                  matter:
                    current?.kind === "case" ? current.id : current?.matter,
                  parent: current?.kind === "client" ? current.id : undefined,
                })
              }
            >
              <Plus />
            </Btn>
          </div>
        </div>
        <Route key={path} />
        <Scheduler />
        {!["assistant", "studio"].includes(page) && (
          <Btn
            className="agentDock"
            label="Abrir agente"
            onClick={() =>
              inspect(
                "ask",
                current?.kind === "case" ? current.id : current?.matter,
              )
            }
          >
            <Orb />
          </Btn>
        )}
        <ContextPanel />
        {palette && <CommandPalette close={() => setPalette(false)} />}
        <div className="bottom">
          {links
            .slice(0, 6)
            .filter((_, i) => i !== 3)
            .map(([k, n, I]) => (
              <A key={k} to={"/" + k} className={group === k ? "active" : ""}>
                <I />
                {n}
              </A>
            ))}
        </div>
      </main>
    </div>
  );
}
export function Overview() {
  const state = useStateDB();
  if (!state)
    return (
      <main className="boot" id="main-content">
        <Brand />
        <h1>Galeeuz</h1>
        <small>Preparando el espacio de trabajo…</small>
      </main>
    );
  return (
    <>
      <Workspace />
      <Question />
      {!state.path.startsWith("/p/") && (
        <Dialog key={state.modal?.action + String(state.modal?.id)} />
      )}
      {(state.notice || state.error) && (
        <div className="toast" role="status">
          {state.error || state.notice}
          {state.error && <Btn onClick={retry}>Reintentar guardado</Btn>}
        </div>
      )}
    </>
  );
}

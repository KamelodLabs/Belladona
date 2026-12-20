"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  PanelLeft,
  Search,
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
  Star,
  Clock3,
  Settings2,
  Menu,
  X,
  ChevronRight,
  Bell,
  ArrowRight,
} from "lucide-react";
import { useStateDB, useApp, open, go, prefs, retry } from "./store";
import { day } from "./model";
import { A, Btn, Header, Results, Field, Rows, Question } from "./ui";
import { Assistant, Brand } from "./assistant";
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
  ["assistant", "Asistente", MessageSquare],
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
  ["favorites", "Favoritos", Star],
  ["history", "Historial", Clock3],
];
function Route() {
  const { page, id, current, list } = useApp();
  if (
    id &&
    current &&
    ((page === "studio" && !["doc", "case"].includes(current.kind)) ||
      (page === "clients" && current.kind !== "client") ||
      (page === "cases" && current.kind !== "case"))
  )
    return (
      <section>
        <h1>Enlace incorrecto</h1>
        <A to="/">Volver</A>
      </section>
    );
  if (
    id &&
    !current &&
    [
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
    case "favorites":
    case "history":
    case "recent":
      return (
        <>
          <Header
            title={
              page === "history"
                ? "Historial"
                : page === "recent"
                  ? "Recientes"
                  : "Favoritos"
            }
          />
          <section>
            <Results mode={page} />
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
              <Btn className="primary">Principal</Btn>
              <Btn className="outline">Secundario</Btn>
              <Btn disabled>Desactivado</Btn>
              <span className="pill">Revisión</span>
              <Btn onClick={() => open("search")}>Diálogo</Btn>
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
function Workspace() {
  const { page, p, list, path } = useApp();
  const [mobile, set] = useState(false),
    [alerts, show] = useState(false);
  const portal = page === "p";
  const tiny = p.sidebar === "mini";
  useEffect(() => {
    document.documentElement.dataset.theme = p.theme;
    document.documentElement.dataset.density = p.density;
    document.title = portal
      ? "Portal · Galeeuz"
      : (links.find((x) => x[0] === page)?.[1] || "Estudio jurídico") +
        " · Galeeuz";
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        set(false);
        show(false);
      }
      if (!portal && (e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        open("search");
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [page, p.theme, p.density, portal]);
  if (portal) return <Portal />;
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
  const deliveries = list("delivery").filter(
    (d) => p.delivery !== "No" && d.status === "Por revisar",
  );
  return (
    <div
      className={"shell " + (tiny ? "mini " : "") + (mobile ? "opened" : "")}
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
              prefs({ sidebar: tiny ? "full" : "mini" });
            }}
          >
            <PanelLeft />
          </Btn>
        </div>
        <div className="navtop">
          <Btn
            className="primary"
            label="Nueva consulta"
            onClick={() => {
              set(false);
              go("/assistant/new/" + crypto.randomUUID());
            }}
          >
            <Plus />
            <span>Nueva consulta</span>
          </Btn>
          <Btn
            label="Buscar ⌘ K"
            onClick={() => {
              set(false);
              open("search");
            }}
          >
            <Search />
            <span>Buscar</span>
            <kbd>⌘ K</kbd>
          </Btn>
        </div>
        <nav>
          {links.map(([key, label, I], i) => (
            <div key={key}>
              {[6, 9, 13].includes(i) && (
                <small className="group">
                  {i === 6 ? "Revisión" : i === 9 ? "Recursos" : "Personal"}
                </small>
              )}
              <A to={"/" + key} className={page === key ? "active" : ""}>
                <I aria-label={label} />
                <span>{label}</span>
                {key === "calendar" && due.length > 0 && (
                  <small className="count">{due.length}</small>
                )}
              </A>
            </div>
          ))}
          <A to="/recent">
            <Clock3 />
            <span>Recientes</span>
          </A>
          {list("case")
            .slice(0, 3)
            .map((d) => (
              <A key={d.id} to={"/cases/" + d.id} className="recent">
                <ChevronRight />
                <span className="clip">{d.name}</span>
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
            <span className="clip">
              {p.name}
              <small>{p.firm} · Demo</small>
            </span>
            <Settings2 />
          </A>
          <Btn label="Notificaciones" onClick={() => show(!alerts)}>
            <Bell />
          </Btn>
        </div>
      </aside>
      {alerts && (
        <div className="notices panel stack">
          <div className="between">
            <b>Notificaciones</b>
            <Btn onClick={() => show(false)}>
              <X />
            </Btn>
          </div>
          <Rows items={due} />
          {deliveries.map((d) => (
            <A key={d.id} to={"/cases/" + d.matter + "/shared"}>
              {d.name} · entrega
            </A>
          ))}
        </div>
      )}
      <main id="main-content">
        <div className="mobile between">
          <Btn label="Abrir navegación" onClick={() => set(true)}>
            <Menu />
          </Btn>
          <b>Galeeuz</b>
          <Btn label="Buscar" onClick={() => open("search")}>
            <Search />
          </Btn>
        </div>
        <Route key={path} />
        <div className="bottom">
          {links
            .slice(0, 6)
            .filter((_, i) => i !== 3)
            .map(([k, n, I]) => (
              <A key={k} to={"/" + k} className={page === k ? "active" : ""}>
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

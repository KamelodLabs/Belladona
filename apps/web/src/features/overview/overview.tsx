"use client";
import { DocumentReader, isBinary } from "./reader";

import { AgentService } from "./service";
import { resolveTheme, themeKey } from "./theme";
import { Scheduler } from "./agent";
import dynamic from "next/dynamic";
import { useEffect } from "react";
import { inspect, dismiss, visit, useStateDB, useApp, retry } from "./store";
import { Modal, Btn, Results, Rows, Question, Toast } from "./ui";
import { Assistant, Brand, Chat } from "./assistant";
import { AllConversations } from "./conversations";
import { Records } from "./records";
import { LibraryScreen } from "./library";
import { ReaderScreen } from "./reader-page";
import { Uploads } from "./uploads";
import { Tools } from "./tools";
import { Portal } from "./sharing";
import { Dialog } from "./forms";
import { NotFound } from "./not-found";
import { destination } from "./nav";
import { Shell } from "./shell";
import { Calendar } from "./tasks";
import { Access, Settings } from "./settings";
const Studio = dynamic(() => import("./studio"), {
  loading: () => <p role="status">Preparando el editor…</p>,
});
const Reviews = dynamic(() => import("./review").then((m) => m.Reviews));
const Compare = dynamic(() => import("./review").then((m) => m.Compare));
function Route() {
  const { page, id, current, tab, sub, path, get, p, query } = useApp();
  const nested = get(tab);
  const folder = get(sub);
  const invalidNested =
    tab &&
    (() => {
      if (page === "cases") {
        if (!["summary", "docs", "work", "agenda", "activity"].includes(tab))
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
      return page !== "settings";
    })();
  const kinds: Record<string, string[]> = {
    studio: ["doc", "case"],
    clients: ["client"],
    library: ["folder"],
    cases: ["case"],
    assistant: ["chat", "case"],
    reviews: ["review"],
    forms: ["form"],
    templates: ["template"],
    guides: ["guide"],
    flows: ["flow"],
  };
  // One page for an unknown address, a deleted record and one this person may
  // not open: the text never says which.
  // A guest reads the documents of one matter and nothing else.
  if (
    p.guest &&
    (!["library", "read"].includes(page) || query.get("view") === "trash")
  )
    return <NotFound />;
  if (
    invalidNested ||
    path.split("/").length > 6 ||
    path.includes("//") ||
    (id && ["history", "calendar"].includes(page)) ||
    (page === "compare" && id && (current?.kind !== "doc" || current.trash)) ||
    (id &&
      kinds[page] &&
      !(id === "new" && ["reviews", "assistant"].includes(page)) &&
      (!current || current.trash || !kinds[page].includes(current.kind)))
  )
    return <NotFound />;
  switch (page) {
    case "assistant":
      return <Assistant />;
    case "studio":
      return <Studio />;
    case "cases":
    case "clients":
      return <Records />;
    case "library":
      return <LibraryScreen />;
    case "read":
      return <ReaderScreen />;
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
      return <AllConversations />;
    default:
      return <NotFound />;
  }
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
  const { page, p, path, current } = useApp();
  const portal = page === "p";
  // An address with more segments is not the editor: it needs the top bar.
  const writing =
    page === "studio" &&
    current?.kind === "doc" &&
    path.split("/").length === 3;
  useEffect(() => {
    document.documentElement.dataset.density = p.density;
    document.title = portal
      ? "Portal · Galeeuz"
      : (destination(location.pathname)?.label ?? "Estudio jurídico") +
        " · Galeeuz";
  }, [page, path, p.density, portal]);
  useEffect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme = resolveTheme(
        p.theme,
        system.matches,
      );
    };
    apply();
    try {
      localStorage.setItem(themeKey, p.theme);
    } catch {
      // Without storage the theme still applies, only after hydration.
    }
    system.addEventListener("change", apply);
    return () => system.removeEventListener("change", apply);
  }, [p.theme]);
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
  return (
    <Shell writing={writing}>
      <Route key={path} />
      <Scheduler />
      <Uploads />
      <ContextPanel />
    </Shell>
  );
}
export function Overview() {
  const state = useStateDB();
  if (!state)
    return (
      <div className="shell bootShell" aria-busy="true">
        <aside className="appSide" aria-hidden="true">
          <Brand />
          {[72, 58, 66, 52, 60, 48].map((w) => (
            <span
              key={w}
              className="skeleton"
              style={{ inlineSize: w + "%" }}
            />
          ))}
        </aside>
        <main id="main-content" role="status">
          <h1 className="visually-hidden">Galeeuz</h1>
          <span className="visually-hidden">
            Preparando el espacio de trabajo…
          </span>
          <section className="stack" aria-hidden="true">
            <span className="skeleton skeletonTitle" />
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="skeleton skeletonRow" />
            ))}
          </section>
        </main>
      </div>
    );
  if (state.loadFailed)
    return (
      <main id="main-content" className="empty boot" role="alert">
        <h1 className="visually-hidden">Galeeuz</h1>
        <b>No se pudo cargar el espacio de trabajo</b>
        <p>{state.error}</p>
        <Btn className="primary" onClick={retry}>
          Reintentar
        </Btn>
      </main>
    );
  return (
    <>
      <AgentService
        key={state.path.startsWith("/p/") ? "portal" : "workspace"}
        enabled={!state.path.startsWith("/p/")}
      >
        <Workspace />
      </AgentService>
      <Question />
      {!state.path.startsWith("/p/") && (
        <Dialog key={state.modal?.action + String(state.modal?.id)} />
      )}
      <Toast
        text={state.error || state.notice || ""}
        retry={state.error ? retry : undefined}
      />
    </>
  );
}

"use client";

import { AgentService } from "./service";
import { resolveTheme, themeKey } from "./theme";
import { Scheduler } from "./agent";
import dynamic from "next/dynamic";
import { useEffect, useSyncExternalStore } from "react";
import { useStateDB, useApp, retry } from "./store";
import { seesInternal } from "./model";
import { Btn, Question, Toast } from "./ui";
import { Assistant, Brand } from "./assistant";
import { AllConversations } from "./conversations";
import { Records } from "./records";
import { LibraryScreen } from "./library";
import { ReaderScreen } from "./reader-page";
import { Uploads } from "./uploads";
import { FirmScreen } from "../firm";
import { Portal } from "../portal";
import { Dialog } from "./forms";
import { NotFound } from "./not-found";
import { destination } from "./nav";
import { Shell } from "./shell";
import { AgendaScreen } from "../agenda";
import { useMedia } from "./studio-chrome";
import { Access, Redirect, signedIn } from "../access";
const Studio = dynamic(() => import("./studio"), {
  loading: () => <p role="status">Preparando el editor…</p>,
});
const ReviewScreen = dynamic(() =>
  import("../table-review").then((m) => m.ReviewScreen),
);
const NewReview = dynamic(() =>
  import("../table-review").then((m) => m.NewReviewScreen),
);
const Compare = dynamic(() =>
  import("../compare").then((m) => m.CompareScreen),
);
function Route() {
  const { page, id, current, tab, sub, path, get, p, query } = useApp();
  const nested = get(tab);
  const folder = get(sub);
  const invalidNested =
    tab &&
    (() => {
      if (page === "cases") {
        if (tab === "requests") {
          const sent = get(sub);
          return !(
            seesInternal(p) &&
            (sub === "new"
              ? p.role !== "Lector"
              : sent?.kind === "share" && sent.matter === id && sent.sentAt)
          );
        }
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
      return true;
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
  // `Despacho` routes itself and refuses what this person may not see.
  if (path.startsWith("/firm/") && !p.guest) return <FirmScreen />;
  if (
    (page === "compare" && !seesInternal(p)) ||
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
      return <AgendaScreen />;
    case "reviews":
      return current?.kind === "review" && current.table ? (
        <ReviewScreen key={current.id} review={current} />
      ) : id === "new" &&
        (!query.get("matter") || get(query.get("matter")!)?.kind === "case") ? (
        <NewReview />
      ) : (
        <NotFound />
      );
    case "compare":
      return <Compare />;
    case "history":
      return <AllConversations />;
    default:
      return <NotFound />;
  }
}
function Workspace() {
  const { page, p, path, current } = useApp();
  const phone = useMedia("(max-width: 768px)");
  // An address with more segments is not the editor: it needs the top bar.
  // A phone only reads, inside the usual header and tab bar.
  const writing =
    !phone &&
    page === "studio" &&
    current?.kind === "doc" &&
    path.split("/").length === 3;
  useEffect(() => {
    document.documentElement.dataset.density = p.density;
    document.title =
      (destination(location.pathname)?.label ?? "Estudio jurídico") +
      " · Galeeuz";
  }, [page, path, p.density]);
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
  if (["login", "verify", "signup", "invite", "onboarding"].includes(page))
    return <Access />;
  // The server is the control; this keeps the screens shut without a session.
  if (!signedIn())
    return (
      <Redirect
        to={
          "/login?next=" +
          encodeURIComponent(location.pathname + location.search)
        }
      />
    );
  return (
    <Shell writing={writing}>
      <Route key={path} />
      <Scheduler />
      <Uploads />
    </Shell>
  );
}
function Boot() {
  return (
    <div className="shell bootShell" aria-busy="true">
      <aside className="appSide" aria-hidden="true">
        <Brand />
        {[72, 58, 66, 52, 60, 48].map((w) => (
          <span key={w} className="skeleton" style={{ inlineSize: w + "%" }} />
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
}
const onPop = (changed: () => void) => {
  window.addEventListener("popstate", changed);
  return () => window.removeEventListener("popstate", changed);
};
export function Overview() {
  // A guest's page must not even read the workspace, so the address is looked
  // at before anything subscribes to the store.
  const path = useSyncExternalStore(
    onPop,
    () => location.pathname,
    () => undefined,
  );
  if (path === undefined) return <Boot />;
  const [, page, token] = path.split("/");
  return page === "p" ? <Portal key={path} token={token ?? ""} /> : <Member />;
}
function Member() {
  const state = useStateDB();
  if (!state) return <Boot />;
  // Signing in does not need a workspace.
  if (state.loadFailed && !/^\/(login|verify|signup|invite)/.test(state.path))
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
      <AgentService enabled>
        <Workspace />
      </AgentService>
      <Question />
      <Dialog key={state.modal?.action + String(state.modal?.id)} />
      <Toast
        text={state.error || state.notice || ""}
        retry={state.error ? retry : undefined}
      />
    </>
  );
}

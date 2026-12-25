import { History, Menu as MenuIcon, Search, WifiOff } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  Banner,
  CollapsedRail,
  IconButton,
  KeyHint,
  MobileHeader,
  NavItem,
  TabBar,
} from "@/shared/ui";
import { AccountMenu } from "./account";
import { Bandeja, InboxPage, useInbox } from "./bandeja";
import { newConversation, newDeadline, uploadDocuments } from "./commands";
import { allowedKey, globalKey, keyLabel } from "./keys";
import { destination, destinationsFor, phoneTab } from "./nav";
import { useMedia, useOnline } from "./media";
import { Palette, SearchPage } from "./palette";
import { Slots } from "./slots";
import { WorkspaceSwitcher } from "./switcher";
import { go, useApp, toast } from "./store";
import { BillingBanner, UsageDialogs } from "../usage";

/** Arrows, Home and End move through the destinations. */
function move(e: KeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  const all = [...e.currentTarget.querySelectorAll("a")];
  const at = all.indexOf(document.activeElement as HTMLAnchorElement);
  const next =
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? all.length - 1
        : (at + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length;
  e.preventDefault();
  all[next]?.focus();
}

/** The primitives draw plain links; this keeps them inside the app. */
function follow(e: MouseEvent<HTMLElement>) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey) return;
  if (e.shiftKey || e.altKey) return;
  const link = (e.target as Element).closest("a");
  const href = link?.getAttribute("href");
  if (!href?.startsWith("/") || link!.target || link!.download) return;
  e.preventDefault();
  go(href);
}

function Sidebar() {
  const { list, path, p } = useApp();
  const current = destination(path)?.href;
  const recent = p.guest
    ? []
    : list("case")
        .toSorted((a, b) => b.at - a.at)
        .slice(0, 5);
  return (
    <aside className="appSide">
      <WorkspaceSwitcher />
      <nav aria-label="Principal" onKeyDown={move}>
        {destinationsFor(p.guest).map((d) => (
          <NavItem
            key={d.href}
            href={d.href}
            icon={d.icon}
            current={current === d.href}
          >
            {d.label}
          </NavItem>
        ))}
      </nav>
      {recent.length > 0 && (
        <nav aria-label="Recientes" className="appRecent">
          <h2>Recientes</h2>
          {recent.map((c) => (
            <a key={c.id} href={"/cases/" + c.id}>
              {c.name}
            </a>
          ))}
        </nav>
      )}
      <AccountMenu />
    </aside>
  );
}

/** A review goes back to the list of its matter, as the desktop crumb does. */
const reviewsOf = (matter?: string) =>
  matter ? "/cases/" + matter + "/work" : "/cases";

export function Shell({
  writing,
  children,
}: {
  writing: boolean;
  children: ReactNode;
}) {
  const { path, p, query, current: record, get } = useApp();
  const phone = useMedia("(max-width: 768px)");
  const narrow = useMedia("(max-width: 1279px)");
  const pending = useInbox().length;
  const destinations = destinationsFor(p.guest);
  const online = useOnline();
  const current = destination(path);
  const parts = path.split("/").filter(Boolean);
  // A table review keeps the whole width for its columns.
  // The editor keeps its whole width: there the sidebar is a drawer.
  const rail =
    !phone &&
    !writing &&
    (narrow || (parts[0] === "reviews" && !!parts[1] && parts[1] !== "new"));
  const [title, setTitle] = useState<HTMLElement | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const [claims, setClaims] = useState(0);
  const claim = useCallback(() => {
    setClaims((n) => n + 1);
    return () => setClaims((n) => n - 1);
  }, []);
  const slots = useMemo(
    () => ({ title, actions, claim, phone }),
    [title, actions, claim, phone],
  );
  // In the editor the sidebar waits behind a button.
  const [menu, setMenu] = useState(false);
  // Layers without an address. They belong to the page they opened on.
  const [layer, setLayer] = useState<{
    name: "search" | "inbox";
    on: string;
  }>();
  const open = layer?.on === path ? layer.name : undefined;
  const show = useCallback(
    (name?: "search" | "inbox") =>
      setLayer(name ? { name, on: location.pathname } : undefined),
    [],
  );
  useEffect(() => {
    function keys(e: globalThis.KeyboardEvent) {
      // The editor binds these keys itself, and a dialog is the top layer.
      if (writing || e.defaultPrevented) return;
      const action = globalKey(e);
      if (!action || document.querySelector("dialog:modal")) return;
      if (!allowedKey(action, p)) return;
      e.preventDefault();
      if (action === "palette") show("search");
      else if (action === "conversation") newConversation();
      else if (action === "upload") uploadDocuments();
      else newDeadline();
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [writing, show, p]);
  // A guest has no inbox, whatever opened the layer.
  const page =
    phone && !writing && !(p.guest && open === "inbox") ? open : undefined;
  const heading = (
    <div className="appTitle">
      <div ref={setTitle} />
      {!claims && <h1>{current?.label ?? "Galeeuz"}</h1>}
    </div>
  );
  // At the left of a section: its history, the search or the account.
  const left =
    current?.href === "/assistant" ? (
      <IconButton
        label="Conversaciones"
        icon={History}
        onClick={() => go("/assistant/all")}
      />
    ) : current?.href === "/firm" ? (
      <AccountMenu compact />
    ) : (
      <IconButton label="Buscar" icon={Search} onClick={() => show("search")} />
    );
  // A conversation keeps the Agente header; only its list has a way back.
  const inside =
    page === "inbox" ||
    (parts[0] === "library" && !!query.get("doc")) ||
    parts[0] === "compare" ||
    (parts.length > (parts[0] === "firm" ? 2 : 1) &&
      (parts[0] !== "assistant" || parts[1] === "all"));
  return (
    <Slots.Provider value={slots}>
      <div
        className={
          "shell app" +
          (writing ? " writingShell" : "") +
          (menu ? " opened" : "")
        }
        onClick={(e) => {
          if ((e.target as Element).closest("a")) setMenu(false);
          follow(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setMenu(false);
        }}
      >
        {menu && (
          <button
            type="button"
            className="appScrim"
            aria-label="Cerrar navegación"
            onClick={() => setMenu(false)}
          />
        )}
        {rail ? (
          <CollapsedRail
            firm={p.firm}
            user={p.name}
            items={destinations}
            current={current?.href ?? ""}
            account={<AccountMenu compact />}
          />
        ) : (
          (!phone || writing) && <Sidebar />
        )}
        <main id="main-content" tabIndex={-1}>
          {writing ? (
            <button
              type="button"
              className="deskMenu"
              aria-label="Menú del despacho"
              title="Menú del despacho"
              onClick={() => setMenu(!menu)}
            >
              <MenuIcon aria-hidden="true" />
            </button>
          ) : phone ? (
            page !== "search" && (
              <>
                <MobileHeader
                  title={page === "inbox" ? "Bandeja" : heading}
                  back={
                    inside
                      ? () =>
                          page
                            ? show()
                            : parts[0] === "compare" && parts[1]
                              ? go("/library?doc=" + parts[1])
                              : go(
                                  parts[0] === "firm"
                                    ? "/firm/" + parts[1]
                                    : parts[0] === "reviews"
                                      ? reviewsOf(
                                          record?.matter ??
                                            get(query.get("matter") ?? "")?.id,
                                        )
                                      : "/" + parts[0],
                                )
                      : undefined
                  }
                  left={left}
                  pending={pending}
                  onInbox={p.guest ? undefined : () => show("inbox")}
                />
                <div className="appActions" ref={setActions} />
              </>
            )
          ) : (
            <header className="appTop">
              {heading}
              <div className="appActions" ref={setActions} />
              <button
                type="button"
                className="appSearchTrigger"
                title="Buscar o ir a"
                onClick={() => show("search")}
              >
                <Search aria-hidden="true" />
                <span>Buscar o ir a…</span>
                <KeyHint>{keyLabel("Ctrl K")}</KeyHint>
              </button>
              {!p.guest && <Bandeja />}
            </header>
          )}
          {!online && !writing && page !== "search" && (
            <div className="appOffline">
              <Banner
                tone="warning"
                icon={WifiOff}
                action={{
                  label: "Reintentar conexión",
                  run: () => {
                    window.dispatchEvent(new Event("online"));
                    if (!navigator.onLine) toast("Sigue sin conexión.");
                  },
                }}
              >
                Sin conexión. Puedes leer lo que ya abriste; los cambios se
                guardan en este equipo y se envían al reconectar.
              </Banner>
            </div>
          )}
          {!page && path.startsWith("/assistant") && <BillingBanner />}
          {page === "search" ? (
            <SearchPage close={() => show()} />
          ) : page === "inbox" ? (
            <InboxPage close={() => show()} />
          ) : null}
          {page ? null : children}
        </main>
        <UsageDialogs />
        {phone && !writing && (
          <TabBar
            items={destinations}
            current={page ? undefined : phoneTab(path)}
          />
        )}
        {!phone && open === "search" && <Palette close={() => show()} />}
      </div>
    </Slots.Provider>
  );
}

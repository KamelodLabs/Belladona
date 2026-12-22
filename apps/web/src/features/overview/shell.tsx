import { Menu as MenuIcon, Search } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { initials, KeyHint, NavItem } from "@/shared/ui";
import { AccountMenu } from "./account";
import { Bandeja } from "./bandeja";
import { destination, destinations } from "./nav";
import { Palette } from "./palette";
import { Slots } from "./slots";
import { go, useApp } from "./store";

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
  const { p, list, path } = useApp();
  const current = destination(path)?.href;
  const recent = list("case")
    .toSorted((a, b) => b.at - a.at)
    .slice(0, 5);
  return (
    <aside className="appSide">
      <div className="appFirm">
        <span className="appMark" aria-hidden="true">
          {initials(p.firm)}
        </span>
        <b title={p.firm}>{p.firm}</b>
      </div>
      <nav aria-label="Principal" onKeyDown={move}>
        {destinations.map((d) => (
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

export function Shell({
  writing,
  children,
}: {
  writing: boolean;
  children: ReactNode;
}) {
  const { path } = useApp();
  const [title, setTitle] = useState<HTMLElement | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const [claims, setClaims] = useState(0);
  const claim = useCallback(() => {
    setClaims((n) => n + 1);
    return () => setClaims((n) => n - 1);
  }, []);
  const slots = useMemo(
    () => ({ title, actions, claim }),
    [title, actions, claim],
  );
  // In the editor the sidebar waits behind a button.
  const [menu, setMenu] = useState(false);
  const [searching, search] = useState(false);
  useEffect(() => {
    function keys(e: globalThis.KeyboardEvent) {
      // The editor binds Ctrl K to its own palette.
      if (writing || e.defaultPrevented) return;
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        search(true);
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [writing]);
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
        <Sidebar />
        <main id="main-content">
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
          ) : (
            <header className="appTop">
              <div className="appTitle">
                <div ref={setTitle} />
                {!claims && <h1>{destination(path)?.label ?? "Galeeuz"}</h1>}
              </div>
              <div className="appActions" ref={setActions} />
              <button
                type="button"
                className="appSearchTrigger"
                title="Buscar o ir a"
                onClick={() => search(true)}
              >
                <Search aria-hidden="true" />
                <span>Buscar o ir a…</span>
                <KeyHint>Ctrl K</KeyHint>
              </button>
              <Bandeja />
            </header>
          )}
          {children}
        </main>
        {searching && <Palette close={() => search(false)} />}
      </div>
    </Slots.Provider>
  );
}

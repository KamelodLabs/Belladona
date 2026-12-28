import { Info, Lock, TriangleAlert, X } from "lucide-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { Button, IconButton } from "./button";
import { onLayerExit, type Exit } from "./layers";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * React removes a closed dialog at once, so it could never animate out. An
 * empty surface of the same size and shape takes its place and fades away;
 * it holds no content, so nothing in it can be read, focused or queried.
 */
function leave(d: HTMLDialogElement) {
  const r = d.getBoundingClientRect();
  const ghost = document.createElement("div");
  ghost.className = "ghost " + d.className;
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  const scrim = document.createElement("div");
  scrim.className = "ghostScrim";
  document.body.append(scrim, ghost);
  requestAnimationFrame(() => {
    ghost.dataset.leaving = scrim.dataset.leaving = "";
  });
  setTimeout(() => {
    ghost.remove();
    scrim.remove();
  }, 260);
}

/** Header, body and, when given, footer of a dialog or a side panel. */
export function DialogFrame({
  title,
  titleId,
  titleProps,
  closeLabel,
  onClose,
  actions,
  footer,
  children,
}: {
  title: ReactNode;
  titleId?: string;
  titleProps?: ComponentProps<"h2">;
  closeLabel?: string;
  onClose: () => void;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <div className="between ui-dialog-head">
        <h2 id={titleId} {...titleProps}>
          {title}
        </h2>
        {actions}
        {closeLabel ? (
          <Button variant="ghost" size="compact" onClick={onClose}>
            {closeLabel} <X aria-hidden="true" />
          </Button>
        ) : (
          <IconButton label="Cerrar" icon={X} onClick={onClose} />
        )}
      </div>
      <div className="stack ui-dialog-body">{children}</div>
      {footer && <div className="ui-dialog-foot">{footer}</div>}
    </>
  );
}

/**
 * A modal on the native dialog: the browser traps the focus and Esc reaches
 * only the top one. On phones it is a bottom sheet. With typed input in a
 * form, leaving asks first.
 */
export function Modal({
  title,
  children,
  drawer = false,
  returnLabel,
  exit,
}: {
  title: string;
  children: ReactNode;
  drawer?: boolean;
  returnLabel?: string;
  exit: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Fields typed into. A sent composer is empty again and a saved form is
  // gone from the DOM: neither has anything left to lose.
  const typed = useRef(new Set<HTMLInputElement>());
  const [asking, ask] = useState(false);
  const leaveBy = (how: Exit) => {
    const layer = matchMedia("(max-width: 768px)").matches ? "sheet" : "dialog";
    if (
      onLayerExit(
        layer,
        how,
        [...typed.current].some((f) => f.isConnected && f.value !== ""),
      ) === "confirm"
    )
      ask(true);
    else exit();
  };
  useLayoutEffect(() => {
    const d = ref.current!;
    const trigger = document.activeElement;
    d.showModal();
    if (!drawer || d.querySelector("[role=search]")) {
      const first = d.querySelector<HTMLElement>(
        drawer
          ? "[role=search] input"
          : "form input:not([type=hidden],[type=file],[type=checkbox]), form textarea, [role=search] input",
      );
      if (first && !first.closest("details:not([open])"))
        first.focus({ preventScroll: true });
    }
    return () => {
      if (!calm() && d.open) leave(d);
      d.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
      // The control that opened it is gone: the heading of the page.
      else {
        const heading = document.querySelector<HTMLElement>("main h1");
        heading?.setAttribute("tabindex", "-1");
        heading?.focus({ preventScroll: true });
      }
    };
  }, [drawer]);
  // On phones a dialog is a bottom sheet: drag the handle down to dismiss.
  function drag(e: React.PointerEvent<HTMLSpanElement>) {
    const d = ref.current!,
      y0 = e.clientY;
    let dy = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    d.style.transition = "none";
    e.currentTarget.onpointermove = (m) => {
      dy = Math.max(0, m.clientY - y0);
      d.style.transform = `translateY(${dy}px)`;
    };
    e.currentTarget.onpointerup = e.currentTarget.onpointercancel = () => {
      d.style.transition = d.style.transform = "";
      if (dy > 90) leaveBy("drag");
    };
  }
  return (
    <dialog
      className={drawer ? "drawer" : "bottomSheet ui-dialog"}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        if (e.target !== ref.current) return;
        e.preventDefault();
        leaveBy("escape");
      }}
      onClick={(e) => {
        if (e.target === ref.current) leaveBy("outside");
      }}
      onInput={(e) => {
        const field = e.target as HTMLInputElement;
        if (field.closest("form")) typed.current.add(field);
      }}
    >
      {!drawer && (
        <span className="grabber" aria-hidden="true" onPointerDown={drag} />
      )}
      {drawer ? (
        <div className="stack pad">
          <div className="between">
            <h2>{title}</h2>
            <Btnish label={returnLabel} onClick={() => leaveBy("close")} />
          </div>
          {children}
        </div>
      ) : (
        <DialogFrame
          title={title}
          closeLabel={returnLabel}
          onClose={() => leaveBy("close")}
        >
          {children}
        </DialogFrame>
      )}
      {asking && <Discard keep={() => ask(false)} discard={exit} />}
    </dialog>
  );
}

function Btnish({ label, onClick }: { label?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label || "Cerrar"}
      aria-label={label || "Cerrar"}
      onClick={onClick}
    >
      {label} <X />
    </button>
  );
}

function Discard({ keep, discard }: { keep: () => void; discard: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="ui-dialog ui-confirm"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        keep();
      }}
    >
      <div className="stack ui-dialog-body">
        <h2 id={id}>¿Descartar los cambios?</h2>
        <div className="end">
          <Button variant="ghost" autoFocus onClick={keep}>
            Seguir editando
          </Button>
          <Button variant="primary" onClick={discard}>
            Descartar
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * The life of a panel that is not modal: focus moves to `start`, `Esc` closes
 * it unless a layer above takes it, and the focus goes back where it was.
 */
export function usePanelLayer(
  start: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const origin = document.activeElement;
    start.current!.focus({ preventScroll: true });
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // A dialog, menu or popover above takes this Esc; one holding the panel
      // is below it.
      const above = [
        ...document.querySelectorAll("dialog:modal, [popover]:popover-open"),
      ].some((layer) => !layer.contains(start.current));
      if (above) return;
      e.preventDefault();
      close.current();
    }
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      if (origin instanceof HTMLElement && origin.isConnected)
        origin.focus({ preventScroll: true });
    };
  }, [start]);
}

/** Not modal: the page stays usable and a click outside does not close it. */
export function SidePanel({
  title,
  onClose,
  actions,
  footer,
  children,
}: {
  title: ReactNode;
  onClose: () => void;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  usePanelLayer(heading, onClose);
  return (
    <aside className="ui-panel" aria-labelledby={id}>
      <DialogFrame
        title={title}
        titleId={id}
        titleProps={{ ref: heading, tabIndex: -1 }}
        onClose={onClose}
        actions={actions}
        footer={footer}
      >
        {children}
      </DialogFrame>
    </aside>
  );
}

const banners = { info: Info, warning: TriangleAlert, readonly: Lock };

export function Banner({
  tone = "info",
  icon,
  action,
  children,
}: {
  tone?: keyof typeof banners;
  /** Says the subject when the icon of the tone does not. */
  icon?: typeof Info;
  action?: { label: string; run: () => void };
  children: ReactNode;
}) {
  const Icon = icon ?? banners[tone];
  return (
    <div className="ui-banner" data-tone={tone} role="status">
      <Icon aria-hidden="true" />
      <p>{children}</p>
      {action && (
        <Button size="compact" onClick={action.run}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

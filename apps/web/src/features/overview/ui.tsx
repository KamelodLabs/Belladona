import { useView } from "./view";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from "react";
import {
  ArrowUpRight,
  ChevronRight,
  FileText,
  Folder,
  X,
  Scale,
  MessageSquare,
  CalendarDays,
  User,
  Table2,
  Search,
  Check,
  BookOpen,
  Link2,
  Handshake,
  Landmark,
  HardHat,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import {
  inspect,
  useStateDB,
  finishQuestion,
  go,
  close,
  useApp,
  visit,
  open,
  toast,
} from "./store";
import { dateLabel, fold, matchesRecord, type Item, type Kind } from "./model";
import { emptyVariant } from "./list-state";
export const names: Record<Kind, string> = {
  case: "Expediente",
  client: "Cliente",
  doc: "Documento",
  folder: "Carpeta",
  task: "Tarea",
  event: "Actividad",
  delivery: "Entrega",
  chat: "Conversación",
  template: "Plantilla",
  tool: "Herramienta",
  guide: "Guía",
  flow: "Flujo",
  form: "Cuestionario",
  review: "Revisión",
  member: "Integrante",
  share: "Enlace",
};
export function Btn({
  label,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label?: string }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      {children}
    </button>
  );
}
export function A({
  to,
  children,
  className = "",
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const active = className.split(" ").includes("active");
  useLayoutEffect(() => {
    const el = link.current;
    const nav = el?.closest<HTMLElement>(".tabs,.settings nav");
    if (!active || !el || !nav || nav.scrollWidth <= nav.clientWidth) return;
    const bounds = el.getBoundingClientRect();
    const strip = nav.getBoundingClientRect();
    if (bounds.left < strip.left || bounds.right > strip.right)
      nav.scrollLeft +=
        bounds.left - strip.left - (strip.width - bounds.width) / 2;
  }, [active, to]);
  return (
    <a
      ref={link}
      aria-current={active ? "page" : undefined}
      href={to}
      className={className}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          const anchor = e.currentTarget;
          if (
            document.startViewTransition &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches &&
            anchor.closest("aside nav, td, .tabs, .bottom") &&
            !document.querySelector("dialog[open]")
          ) {
            const record = anchor.closest("td")?.querySelector("b");
            if (record) record.style.viewTransitionName = "record-title";
            document.startViewTransition(() => {
              go(to);
              if (record) record.style.viewTransitionName = "";
            });
          } else go(to);
        }
      }}
    >
      {children}
    </a>
  );
}
/** A segmented tab strip whose indicator slides to the active tab. */
export function Tabs({
  as: Tag = "nav",
  children,
}: {
  as?: "nav" | "div";
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const strip = ref.current!;
    const place = () => {
      const tab = strip.querySelector<HTMLElement>(".active");
      if (!tab) return strip.removeAttribute("data-indicator");
      const total = strip.scrollWidth;
      strip.style.setProperty("--tabs-w", total + "px");
      strip.style.setProperty("--tab-l", tab.offsetLeft + "px");
      strip.style.setProperty(
        "--tab-r",
        total - tab.offsetLeft - tab.offsetWidth + "px",
      );
      strip.dataset.indicator = "";
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(strip);
    return () => watch.disconnect();
  });
  return (
    <Tag className="tabs" ref={ref as never}>
      {children}
    </Tag>
  );
}
export function Header({
  title,
  back,
  children,
}: {
  title: string;
  back?: [string, string];
  children?: ReactNode;
}) {
  return (
    <header>
      <div className="crumb">
        {back && (
          <>
            <A to={back[0]}>{back[1]}</A>
            <ChevronRight />
          </>
        )}
        <h1>{title}</h1>
      </div>
      <div className="flex">{children}</div>
    </header>
  );
}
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
  ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--origin:${d.style.getPropertyValue("--origin") || "center"}`;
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
export function Modal({
  title,
  children,
  drawer = false,
  returnLabel,
  exit = close,
}: {
  title: string;
  children: ReactNode;
  drawer?: boolean;
  returnLabel?: string;
  exit?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    const trigger = document.activeElement;
    d.showModal();
    // Grow from the control that opened it.
    if (trigger instanceof HTMLElement && !drawer) {
      const t = trigger.getBoundingClientRect(),
        r = d.getBoundingClientRect();
      if (t.width && r.width)
        d.style.setProperty(
          "--origin",
          `${t.left + t.width / 2 - r.left}px ${t.top + t.height / 2 - r.top}px`,
        );
    }
    if (!drawer || d.querySelector(".find")) {
      const first = d.querySelector<HTMLElement>(
        drawer
          ? ".find input"
          : "form input:not([type=hidden],[type=file],[type=checkbox]), form textarea, .find input",
      );
      if (first && !first.closest("details:not([open])"))
        first.focus({ preventScroll: true });
    }
    return () => {
      if (!calm() && d.open) leave(d);
      d.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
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
      if (dy > 90) exit();
    };
  }
  return (
    <dialog
      className={drawer ? "drawer" : "bottomSheet"}
      ref={ref}
      aria-label={title}
      onCancel={exit}
      onClick={(e) => {
        if (e.target === ref.current) exit();
      }}
    >
      {!drawer && (
        <span className="grabber" aria-hidden="true" onPointerDown={drag} />
      )}
      <div className="stack pad">
        <div className="between">
          <h2>{title}</h2>
          <Btn label={returnLabel || "Cerrar"} onClick={exit}>
            {returnLabel} <X />
          </Btn>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Field({
  name,
  title,
  value = "",
  options,
  area = false,
  required = false,
  type = "text",
  hint,
}: {
  name: string;
  title: string;
  value?: string;
  options?: string[] | [string, string][];
  area?: boolean;
  required?: boolean;
  type?: string;
  hint?: string;
}) {
  const common = { name, defaultValue: value, required, placeholder: hint };
  return (
    <label>
      {title}
      {area ? (
        <textarea rows={5} {...common} />
      ) : options ? (
        <select {...common}>
          {options.map((o) =>
            typeof o === "string" ? (
              <option key={o}>{o}</option>
            ) : (
              <option key={o[0]} value={o[0]}>
                {o[1]}
              </option>
            ),
          )}
        </select>
      ) : (
        <input type={type} {...common} />
      )}
    </label>
  );
}
function optionLabel(d: Item) {
  return d.kind === "case" && d.folio ? d.name + " · " + d.folio : d.name;
}
export function Picker({
  kind,
  value,
  onChange,
  empty = "Todos",
  data,
}: {
  kind: Kind;
  value: string;
  onChange: (id: string) => void;
  empty?: string;
  data?: Item[];
}) {
  const { list } = useApp();
  return (
    <select
      aria-label={names[kind]}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {empty && <option value="">{empty}</option>}
      {(data || list(kind)).map((d) => (
        <option key={d.id} value={d.id}>
          {optionLabel(d)}
        </option>
      ))}
    </select>
  );
}
export function DialogActions({ label = "Guardar" }: { label?: string }) {
  return (
    <div className="end">
      <Btn onClick={close}>Cancelar</Btn>
      <button className="primary">{label}</button>
    </div>
  );
}
export const opts = (a: Item[]): [string, string][] => [
  ["", "Sin asignar"],
  ...a.map((d): [string, string] => [d.id, optionLabel(d)]),
];
export function Find({
  value,
  set,
  hint = "Buscar…",
}: {
  value: string;
  set: (v: string) => void;
  hint?: string;
}) {
  return (
    <div className="find">
      <Search />
      <input
        aria-label={hint}
        placeholder={hint}
        value={value}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.preventDefault();
            e.stopPropagation();
            set("");
          }
          if (e.key === "Enter" && e.currentTarget.form) e.preventDefault();
        }}
      />
      {value && (
        <Btn
          label="Borrar búsqueda"
          onClick={(e) => {
            set("");
            e.currentTarget.parentElement?.querySelector("input")?.focus();
          }}
        >
          <X />
        </Btn>
      )}
    </div>
  );
}
const matterIcons: Record<string, LucideIcon> = {
  Mercantil: Handshake,
  Familiar: UsersRound,
  Constitucional: Landmark,
  Laboral: HardHat,
};
export function Icon({ kind, tag }: { kind: Kind; tag?: string }) {
  const I =
    (kind === "case" && tag && matterIcons[tag]) ||
    (
      {
        case: Scale,
        doc: FileText,
        folder: Folder,
        chat: MessageSquare,
        task: CalendarDays,
        client: User,
        review: Table2,
        share: Link2,
      } as Partial<Record<Kind, LucideIcon>>
    )[kind] ||
    BookOpen;
  return (
    <span className={"tile " + kind}>
      <I />
    </span>
  );
}
/** One headline, one line and one primary action; a search that found nothing says so. */
export function Empty({
  filtered = false,
  title,
  hint,
  action,
  children,
}: {
  filtered?: boolean;
  title?: string;
  hint?: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const none = emptyVariant(filtered) === "no-results";
  return (
    <div className="empty" data-variant={none ? "no-results" : "first-run"}>
      {none ? <Search aria-hidden="true" /> : <Folder aria-hidden="true" />}
      <b>
        {title ||
          children ||
          (none ? "Sin resultados" : "Aún no hay nada aquí")}
      </b>
      {(hint || none) && (
        <p>{hint || "Prueba con otra búsqueda o quita los filtros."}</p>
      )}
      {action}
    </div>
  );
}
export function Rows({
  items,
  onSelect,
  limit = 10,
  filtered = false,
  empty,
}: {
  items: Item[];
  onSelect?: (d: Item) => void;
  limit?: number;
  /** Active search or filters: an empty list then reads as "no results". */
  filtered?: boolean;
  empty?: { title: string; hint?: string; action?: ReactNode };
}) {
  const { get } = useApp();
  const [max, set] = useState(limit);
  return items.length ? (
    <div>
      {items.slice(0, max).map((d) => (
        <div key={d.id} className="between line">
          <button
            className="grow start"
            onClick={() =>
              onSelect
                ? onSelect(d)
                : ["doc", "chat", "case", "client"].includes(d.kind)
                  ? inspect(d.kind, d.id)
                  : visit(d)
            }
          >
            <Icon kind={d.kind} tag={d.tag} />
            <span className="clip">
              {d.name}
              <small>
                {get(d.matter)?.name || get(d.client)?.name || names[d.kind]}
              </small>
            </span>
            <small aria-hidden="true" className="rowDate">
              {dateLabel(d.kind === "task" ? d.date : d.at)}
            </small>
            <ArrowUpRight aria-hidden="true" />
          </button>
        </div>
      ))}
      {max < items.length && (
        <Btn className="outline" onClick={() => set(max + limit)}>
          Mostrar más
        </Btn>
      )}
    </div>
  ) : (
    <Empty filtered={filtered} {...empty} />
  );
}
export function Multi({
  items,
  selected,
  set,
}: {
  items: Item[];
  selected: string[];
  set: (ids: string[]) => void;
}) {
  const [q, setQ] = useState("");
  const { get } = useApp();
  const visible = items.filter((d) =>
    fold(
      [
        d.name,
        get(d.matter)?.folio,
        get(d.matter)?.name,
        get(d.parent)?.name,
      ].join(" "),
    ).includes(fold(q.trim())),
  );
  return (
    <>
      {(items.length > 5 || q) && (
        <Find hint="Filtrar documentos" value={q} set={setQ} />
      )}
      {selected.length > 0 && (
        <div className="between">
          <small role="status">
            {selected.length} de {items.length} seleccionados
          </small>
          <Btn onClick={() => set([])}>Quitar selección</Btn>
        </div>
      )}
      <div className="checklist">
        {visible.map((d) => (
          <button
            type="button"
            key={d.id}
            aria-pressed={selected.includes(d.id)}
            onClick={() =>
              set(
                selected.includes(d.id)
                  ? selected.filter((x) => x !== d.id)
                  : [...selected, d.id],
              )
            }
          >
            <Icon kind={d.kind} />
            <span>
              {d.name}
              <small>
                {[get(d.matter)?.folio, get(d.matter)?.name]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
            {selected.includes(d.id) && <Check />}
          </button>
        ))}
        {!visible.length &&
          (q ? "Sin coincidencias" : "Sin elementos disponibles")}
      </div>
    </>
  );
}
export function Results() {
  const { db, get } = useApp();
  const [q, set] = useView<string>("results-history", "");
  const [scope, changeScope] = useState("");
  const [kind, changeKind] = useState("");
  const filtered = db.items.filter(
    (d) =>
      !d.trash &&
      ["review", "chat"].includes(d.kind) &&
      (!scope || d.matter === scope) &&
      (!kind || d.kind === kind) &&
      matchesRecord(q, d, get(d.client), [
        d.text,
        get(d.matter)?.name,
        ...(d.messages || []).flatMap((m) => [m.q, m.a]),
      ]),
  );
  return (
    <div className="stack">
      <Find value={q} set={set} hint="Buscar por asunto, folio o contenido" />
      <div className="sessionFilters">
        <label>
          Expediente
          <Picker kind="case" value={scope} onChange={changeScope} />
        </label>
        <label>
          Actividad
          <select value={kind} onChange={(e) => changeKind(e.target.value)}>
            <option value="">Toda</option>
            <option value="chat">Conversaciones</option>
            <option value="review">Revisiones</option>
          </select>
        </label>
      </div>
      <div className="between">
        <small role="status">{filtered.length} resultados</small>
        {(scope || kind || q) && (
          <Btn
            onClick={() => {
              set("");
              changeScope("");
              changeKind("");
            }}
          >
            Limpiar filtros
          </Btn>
        )}
      </div>
      <Rows
        items={filtered}
        filtered={!!(scope || kind || q)}
        empty={{
          title: "Aún no hay actividad",
          hint: "Las conversaciones y revisiones aparecerán aquí.",
        }}
        onSelect={(d) => {
          close();
          visit(d);
        }}
      />
    </div>
  );
}
export function Edit({ d }: { d: Item }) {
  const { p } = useApp();
  return (
    <Btn
      className="outline"
      disabled={p.role === "Lector"}
      onClick={() => open("edit", { id: d.id })}
    >
      Editar
    </Btn>
  );
}

export function Question() {
  const q = useStateDB()?.question;
  if (!q) return null;
  return (
    <Modal title={q.title} exit={() => finishQuestion()}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          finishQuestion(
            q.confirmOnly
              ? "ok"
              : String(new FormData(e.currentTarget).get("answer")).trim(),
          );
        }}
      >
        {q.confirmOnly && q.value && (
          <p className="confirmationDetails">{q.value}</p>
        )}
        {!q.confirmOnly && (
          <Field
            area
            name="answer"
            title="Contenido"
            value={q.value}
            required
          />
        )}
        <div className="end">
          <Btn onClick={() => finishQuestion()}>Cancelar</Btn>
          <button className="primary">
            {q.confirmOnly ? "Confirmar" : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Keeps the last truthy value around while it animates out. */
export function useRetained<T>(value: T, ms: number) {
  const [kept, set] = useState(value);
  if (value && value !== kept) set(value);
  useEffect(() => {
    if (value) return;
    const t = setTimeout(() => set(value), calm() ? 0 : ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return value || kept;
}
/** A toast that stays in the DOM until its exit finishes; swipe sideways to dismiss. */
export function Toast({ text, retry }: { text: string; retry?: () => void }) {
  const kept = useRetained(text, 200);
  if (!kept) return null;
  return (
    <div
      className="toast"
      role="status"
      data-open={!!text}
      onPointerDown={(e) => {
        if (e.pointerType !== "touch" || retry) return;
        const el = e.currentTarget,
          x0 = e.clientX;
        let dx = 0;
        el.setPointerCapture(e.pointerId);
        el.style.transition = "none";
        el.onpointermove = (m) => {
          dx = m.clientX - x0;
          el.style.setProperty("--drag", dx + "px");
        };
        el.onpointerup = el.onpointercancel = () => {
          el.style.transition = "";
          el.style.removeProperty("--drag");
          if (Math.abs(dx) > 60) toast("");
        };
      }}
    >
      {kept}
      {retry && <Btn onClick={retry}>Reintentar guardado</Btn>}
    </div>
  );
}

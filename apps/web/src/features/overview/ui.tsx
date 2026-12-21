import { useView } from "./view";
import {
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
} from "./store";
import { dateLabel, fold, matchesRecord, type Item, type Kind } from "./model";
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
      d.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, [drawer]);
  return (
    <dialog
      className={drawer ? "drawer" : undefined}
      ref={ref}
      aria-label={title}
      onCancel={exit}
      onClick={(e) => {
        if (e.target === ref.current) exit();
      }}
    >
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
export function Icon({ kind }: { kind: Kind }) {
  const I =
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
      } as Partial<Record<Kind, typeof Scale>>
    )[kind] || BookOpen;
  return (
    <span className={"tile " + kind}>
      <I />
    </span>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Folder />
      {children}
    </div>
  );
}
export function Rows({
  items,
  onSelect,
  limit = 10,
}: {
  items: Item[];
  onSelect?: (d: Item) => void;
  limit?: number;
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
            <Icon kind={d.kind} />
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
    <Empty>Sin resultados</Empty>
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

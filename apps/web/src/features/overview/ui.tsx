import {
  Btn,
  Find,
  Field,
  Tabs,
  Modal as ModalBase,
  Toast as ToastBase,
  EmptyState,
  useRetained,
  Breadcrumb,
} from "@/shared/ui";
import { createPortal } from "react-dom";
import { Slots } from "./slots";
import { useView } from "./view";
import { redirect } from "./routes";
import {
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  FileText,
  Folder,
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
export { Btn, Find, Field, Tabs, useRetained };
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
      href={redirect(to)}
      className={className}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          const anchor = e.currentTarget;
          if (
            document.startViewTransition &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches &&
            anchor.closest("aside nav, td, .bottom") &&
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
  plain,
  children,
}: {
  title: string;
  back?: [string, string];
  /** The page draws its own heading: the bar only says where it is. */
  plain?: boolean;
  children?: ReactNode;
}) {
  const slots = useContext(Slots);
  const claim = slots?.claim;
  useLayoutEffect(() => claim?.(), [claim]);
  if (!slots?.title || !slots.actions) return null;
  return (
    <>
      {createPortal(
        plain && slots.phone ? (
          <p className="appTitleText">{back?.[1] ?? title}</p>
        ) : back && !slots.phone ? (
          <Breadcrumb heading={!plain} items={[[back[1], back[0]], [title]]} />
        ) : (
          <h1>{title}</h1>
        ),
        slots.title,
      )}
      {createPortal(children, slots.actions)}
    </>
  );
}
export function Modal({
  exit = close,
  ...props
}: Omit<ComponentProps<typeof ModalBase>, "exit"> & { exit?: () => void }) {
  return <ModalBase exit={exit} {...props} />;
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
  const variant = emptyVariant(filtered);
  const none = variant === "no-results";
  return (
    <EmptyState
      icon={none ? Search : Folder}
      variant={variant}
      action={action}
      title={
        title || children || (none ? "Sin resultados" : "Aún no hay nada aquí")
      }
    >
      {hint || (none && "Prueba con otra búsqueda o quita los filtros.")}
    </EmptyState>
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

/** The app's one toast. An error stays until it is retried or dismissed. */
export function Toast({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <ToastBase
      text={text}
      tone={retry ? "error" : "neutral"}
      action={retry && { label: "Reintentar guardado", run: retry }}
      onClose={() => toast("")}
    />
  );
}

const firmTabs: [href: string, label: string, pages: string[]][] = [
  ["/firm/playbooks", "Playbooks", ["guides"]],
  ["/firm/templates", "Plantillas", ["templates", "forms"]],
  ["/firm/scheduled", "Programado", ["flows"]],
  ["/firm/team", "Equipo", ["team"]],
  ["/firm/settings/profile", "Ajustes", ["settings"]],
];

/** The sections of Despacho. */
export function FirmTabs() {
  const { page, id } = useApp();
  const at = page === "settings" && id === "team" ? "team" : page;
  return (
    <Tabs>
      {firmTabs.map(([href, label, pages]) => {
        const active = pages.includes(at);
        return (
          <A key={href} to={href} className={active ? "active" : ""}>
            {label}
          </A>
        );
      })}
    </Tabs>
  );
}

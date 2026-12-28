import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Download,
  Equal,
  Files,
  Lock,
  ScanLine,
  Upload,
} from "lucide-react";
import type { Document, RichText } from "../../contracts";
import {
  Button,
  Checkbox,
  EmptyState,
  IconButton,
  Menu,
  MenuItem,
  SegmentedControl,
} from "../../shared/ui";
import { row, type Item } from "../overview/model";
import {
  go,
  reload,
  save,
  toast,
  useApp,
  useStateDB,
  visit,
} from "../overview/store";
import { recognizePort } from "../overview/recognize-port";
import { errorMessage } from "../../shared/use-load";
import { memberOf } from "../overview/member";
import { marksOf, toggled } from "./marks";
import { importFiles } from "../overview/files";
import { canEdit } from "../table-review/model";
import { useFirm } from "../firm/use-firm";
import {
  compare,
  missingText,
  pages,
  paragraphs,
  type Change,
  type ChangeType,
  type Comparison,
  type Paragraph,
  type Side,
} from "./model";
import { PhoneCompare } from "./phone";
import { useMedia } from "../overview/studio-chrome";

export type CompareVersion = {
  number: string;
  /** For the pill, such as `Contraparte`. */
  short: string;
  /** For the pane heading. */
  long: string;
  at: number;
  text: string;
  json?: RichText;
};
const shortDate = (at: number) =>
  new Date(at).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
const named = (origin = "Guardada") =>
  /^Recibida/.test(origin)
    ? { short: "Contraparte", long: "Recibida de la contraparte" }
    : { short: origin, long: origin };

/** Saved versions first, then the document as it is now. */
export function versionsOf(d: Document): CompareVersion[] {
  return [
    ...(d.versions ?? []).map((v) => ({
      ...named(v.origin || v.label),
      at: v.at,
      text: v.text,
      json: v.json,
    })),
    {
      ...named(d.origin || "Actual"),
      at: d.at,
      text: d.text ?? "",
      json: d.json,
    },
  ].map((v, i) => ({ ...v, number: "v" + (i + 1) }));
}

/** The newer text with every change marked as a tracked change. */
export function redline(
  a: CompareVersion,
  b: CompareVersion,
  author: string,
  at: number,
  /** Member who made the redline. */
  by = "",
): RichText {
  const result = compare(a, b)!;
  const mark = (type: "insertion" | "deletion") => ({
    type,
    attrs: { author, at, ...(by && { by }) },
  });
  const lines: RichText[][] = [[]];
  for (const op of result.ops)
    op.text.split("\n").forEach((text, i) => {
      if (i) lines.push([]);
      if (!text) return;
      const marks =
        op.side === "both"
          ? undefined
          : [mark(op.side === "new" ? "insertion" : "deletion")];
      lines.at(-1)!.push({ type: "text", text, ...(marks && { marks }) });
    });
  return {
    type: "doc",
    content: lines.map((content) => ({
      type: "paragraph",
      ...(content.length && { content }),
    })),
  };
}

const typeName: Record<ChangeType, string> = {
  replaced: "Reemplazado",
  inserted: "Insertado",
  deleted: "Eliminado",
  moved: "Movido",
  format: "Formato",
};
const plural = (n: number, one: string, many = one + "s") =>
  `${n} ${n === 1 ? one : many}`;
const tone = (type: ChangeType) =>
  type === "deleted" ? "del" : type === "moved" ? "moved" : type;

function Text({
  list,
  anchors,
  focus,
}: {
  list: Paragraph[];
  /** Changes whose fragment address lands in this copy. */
  anchors: Set<string>;
  focus?: string;
}) {
  const seen = new Set<string>();
  return list.map((p, i) => (
    <p key={i} data-heading={p.heading || undefined}>
      {p.parts.map((part, j) => {
        if (!part.type) return <span key={j}>{part.text}</span>;
        const id =
          part.change && anchors.has(part.change) && !seen.has(part.change)
            ? part.change
            : undefined;
        if (id) seen.add(id);
        const Tag = part.type === "del" ? "del" : "ins";
        return (
          <Tag
            key={j}
            id={id}
            data-change={part.change}
            data-moved={part.type === "moved" || undefined}
            data-focus={part.change === focus || undefined}
          >
            {part.text}
          </Tag>
        );
      })}
    </p>
  ));
}

function Pill({
  label,
  value,
  list,
  choose,
}: {
  label: string;
  value: number;
  list: CompareVersion[];
  choose: (i: number) => void;
}) {
  const v = list[value];
  return (
    <Menu
      label={label}
      trigger={(props) => (
        <button type="button" className="cmp-pill" title={label} {...props}>
          <b>{v.number}</b>{" "}
          <span>
            {v.short} · {shortDate(v.at)}
          </span>
          <ChevronDown aria-hidden="true" />
        </button>
      )}
    >
      {list.map((option, i) => (
        <MenuItem
          key={i}
          selection="radio"
          checked={i === value}
          onClick={() => choose(i)}
        >
          {option.number} · {option.short} · {shortDate(option.at)}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** This member's `Revisado` marks, kept as a record. Empty without a store. */
function useMarks(key: string, matter?: string) {
  const db = useStateDB()?.db;
  const member = db ? memberOf(db) : "";
  const reviewed = db ? marksOf(db.items, member, key) : [];
  const toggle = (change: string) =>
    db &&
    save(toggled(db.items, member, key, change, matter) as Item, "", true);
  return [reviewed, toggle] as const;
}

export function CompareView({
  left,
  right,
  index,
  newer,
  canExport,
  inline = false,
  onSide,
  onRight,
  onView,
  onExport,
  onUpload,
}: {
  left: Document;
  right: Document;
  /** Position of the older version in `left`; -1 is its current text. */
  index: number;
  /** Position of the newer version in `right`; its last one when omitted. */
  newer?: number;
  canExport: boolean;
  inline?: boolean;
  onSide?: (index: number) => void;
  onRight?: (index: number) => void;
  onView?: (inline: boolean) => void;
  onExport?: (a: CompareVersion, b: CompareVersion) => void;
  onUpload?: (files: File[]) => void;
}) {
  const olds = versionsOf(left),
    news = versionsOf(right);
  const from = index < 0 ? olds.length - 1 : index;
  const [chosen, setTo] = useState(newer);
  const to = chosen !== undefined && news[chosen] ? chosen : news.length - 1;
  const a = olds[from],
    b = news[to];
  const same = left.id === right.id && from === to;
  const unreadable = missingText(left, a) ?? missingText(right, b);
  const result: Comparison | undefined =
    same || unreadable ? undefined : compare(a, b);
  const [hideFormat, hide] = useState(false);
  const all = result?.changes ?? [];
  const changes = hideFormat ? all.filter((c) => c.type !== "format") : all;
  const substantive = all.filter((c) => c.type !== "format").length;
  const key = `compare:${left.id}:${from}:${right.id}:${to}`;
  const [reviewed, toggle] = useMarks(key, left.matter);
  const [focus, setFocus] = useState<string>();
  const [shown, setShown] = useState<[number, number]>([1, changes.length]);
  const [page, setPage] = useState(1);
  const panes = useRef<(HTMLDivElement | null)[]>([]);
  const list = useRef<HTMLOListElement>(null);

  function measure() {
    const box = list.current;
    if (!box) return;
    const rows = [...box.children] as HTMLElement[];
    const top = box.scrollTop,
      bottom = top + box.clientHeight;
    const visible = rows.flatMap((r, i) =>
      r.offsetTop + r.offsetHeight / 2 > top &&
      r.offsetTop + r.offsetHeight / 2 < bottom
        ? [i + 1]
        : [],
    );
    if (visible.length) setShown([visible[0], visible.at(-1)!]);
  }
  useEffect(measure, [changes.length, inline]);

  function reveal(id: string) {
    setFocus(id);
    for (const pane of panes.current) {
      const target = pane?.querySelector<HTMLElement>(`[data-change="${id}"]`);
      if (!pane || !target) continue;
      const box = pane.getBoundingClientRect(),
        at = target.getBoundingClientRect();
      if (at.top < box.top || at.bottom > box.bottom)
        pane.scrollTop += at.top - box.top - pane.clientHeight / 3;
    }
  }
  function scrolled(i: number) {
    const source = panes.current[i]!;
    const other = panes.current[1 - i];
    if (other && Math.abs(other.scrollTop - source.scrollTop) > 1)
      other.scrollTop = source.scrollTop;
    const sheets = [...source.querySelectorAll<HTMLElement>(".cmp-sheet")];
    setPage(
      sheets.filter((s) => s.offsetTop <= source.scrollTop + 40).length || 1,
    );
  }

  // A link to a change lands on it, after a reload too.
  useEffect(() => {
    function follow() {
      const hash = location.hash;
      if (!hash || hash === "#main-content") return;
      const target =
        /^#change\d+$/.test(hash) && document.getElementById(hash.slice(1));
      if (!target)
        return toast("No se encontró el cambio en esta comparación.");
      target.tabIndex = -1;
      setFocus(hash.slice(1));
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest" });
    }
    // The page opens where the first change is.
    const first = panes.current
      .at(-1)
      ?.querySelector("[data-change]")
      ?.closest<HTMLElement>(".cmp-sheet");
    if (first) {
      const at = [...first.parentElement!.children].indexOf(first);
      panes.current.forEach((pane, i) => {
        const sheet = pane?.children[at] as HTMLElement | undefined;
        if (!pane || !sheet) return;
        pane.scrollTop = sheet.offsetTop - 16;
        scrolled(i);
      });
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [inline]);

  const inOld = new Set(
    changes.filter((c) => c.type === "deleted" && !inline).map((c) => c.id),
  );
  const inNew = new Set(
    changes.filter((c) => !inOld.has(c.id)).map((c) => c.id),
  );
  let offset = 0;
  const ticks = new Map<string, number>();
  for (const op of result?.ops ?? []) {
    if (op.change && !ticks.has(op.change)) ticks.set(op.change, offset);
    offset += op.text.length;
  }
  // The ruler spreads the changes from the first to the last one.
  const start = Math.min(...ticks.values()),
    span = Math.max(...ticks.values()) - start || 1;
  // Ticks that would land on each other are pushed apart, so all are reachable.
  const placed = new Map<string, number>();
  let last = 0;
  for (const [id, at] of [...ticks].sort((x, y) => x[1] - y[1])) {
    last = Math.max(last + 3, 7 + (86 * (at - start)) / span);
    placed.set(id, Math.min(last, 98));
  }
  const tick = (id: string) => placed.get(id) ?? 98;

  const pane = (side: Side, i: number, anchors: Set<string>) => {
    const sheets = pages(paragraphs(result!, side));
    return (
      <div
        className="cmp-scroll"
        ref={(node) => {
          panes.current[i] = node;
        }}
        onScroll={() => scrolled(i)}
        tabIndex={0}
        role="region"
        aria-label={
          side === "both"
            ? "Texto comparado"
            : side === "old"
              ? `Texto de ${a.number}`
              : `Texto de ${b.number}`
        }
      >
        {sheets.map((sheet, n) => (
          <article key={n} className="cmp-sheet" data-theme="light">
            <Text list={sheet} anchors={anchors} focus={focus} />
          </article>
        ))}
      </div>
    );
  };

  const count =
    left.pageCount ?? (result ? pages(paragraphs(result, "old")).length : 0);

  return (
    <div className="cmp" data-view={inline ? "inline" : "split"}>
      <header className="cmp-bar">
        <IconButton
          label="Volver"
          icon={ArrowLeft}
          onClick={() => go("/library?doc=" + encodeURIComponent(left.id))}
        />
        <a href={"/library?doc=" + left.id}>{left.title ?? left.name}</a>
        <ChevronRight aria-hidden="true" />
        <h1>Comparar</h1>
        <div className="cmp-pills">
          <Pill
            label="Versión anterior"
            value={from}
            list={olds}
            choose={(i) => onSide?.(i)}
          />
          <ArrowRight aria-hidden="true" />
          <Pill
            label="Versión nueva"
            value={to}
            list={news}
            choose={(i) => {
              setTo(i);
              onRight?.(i);
            }}
          />
        </div>
        <SegmentedControl
          label="Vista"
          value={inline ? "inline" : "split"}
          options={[
            ["split", "Lado a lado"],
            ["inline", "En línea"],
          ]}
          onChange={(v) => onView?.(v === "inline")}
        />
        <Button
          icon={Download}
          disabled={!canExport || !result}
          onClick={() => onExport?.(a, b)}
        >
          Exportar redline
        </Button>
      </header>
      {same ? (
        <div className="cmp-state">
          <EmptyState
            icon={Files}
            title="Elige con qué comparar"
            action={
              <>
                <select
                  aria-label="Versión"
                  value=""
                  disabled={olds.length < 2}
                  onChange={(e) => onSide?.(Number(e.target.value))}
                >
                  <option value="">Selecciona una versión</option>
                  {olds.slice(0, -1).map((v, i) => (
                    <option key={i} value={i}>
                      {v.number} · {v.short} · {shortDate(v.at)}
                    </option>
                  ))}
                </select>
                <label className="ui-btn ui-btn-ghost">
                  <Upload aria-hidden="true" />
                  Subir otro archivo
                  <input
                    className="visually-hidden"
                    type="file"
                    accept=".docx,.txt"
                    disabled={!canExport}
                    onChange={(e) =>
                      onUpload?.(Array.from(e.target.files ?? []))
                    }
                  />
                </label>
              </>
            }
          >
            La {b.number} es la versión actual. Selecciona una anterior o sube
            otro archivo.
          </EmptyState>
        </div>
      ) : unreadable ? (
        <div className="cmp-state">
          <EmptyState
            icon={ScanLine}
            title={unreadable.title}
            action={
              unreadable.scan ? (
                <Button
                  disabled={!recognizePort || !canExport}
                  onClick={() =>
                    void recognizePort!
                      .recognize(unreadable.scan!.id)
                      .then(reload, (error) => toast(errorMessage(error)))
                  }
                >
                  Reconocer texto y reintentar
                </Button>
              ) : undefined
            }
          >
            {unreadable.body}
            {unreadable.scan &&
              !recognizePort &&
              " El reconocimiento de texto aún no está conectado."}
          </EmptyState>
        </div>
      ) : !result ? (
        <div className="cmp-state">
          <EmptyState icon={Files} title="Comparación demasiado grande">
            La comparación supera el límite local. Prueba con fragmentos más
            cortos.
          </EmptyState>
        </div>
      ) : !changes.length ? (
        <div className="cmp-state">
          <EmptyState
            icon={Equal}
            title="Sin diferencias"
            action={
              hideFormat && all.length ? (
                <Button onClick={() => hide(false)}>
                  Mostrar cambios de formato
                </Button>
              ) : undefined
            }
          >
            El texto de {a.number} y {b.number} es idéntico.
            {hideFormat && " Los cambios de formato están ocultos."}
          </EmptyState>
        </div>
      ) : (
        <div className="cmp-body">
          {inline ? (
            <div className="cmp-pane">{pane("both", 0, inNew)}</div>
          ) : (
            <>
              <section className="cmp-pane" aria-label={a.long}>
                <header>
                  <h2>
                    {a.number} · {a.long}
                  </h2>
                  <span>
                    pág. {Math.min(page, count)} de {count}
                  </span>
                </header>
                {pane("old", 0, inOld)}
              </section>
              <nav className="cmp-ruler" aria-label="Mapa de cambios">
                {changes.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    data-type={tone(c.type)}
                    aria-label={`${typeName[c.type]} ${c.clause}`}
                    aria-current={c.id === focus || undefined}
                    style={{
                      insetBlockStart: tick(c.id) + "%",
                    }}
                    onClick={() => reveal(c.id)}
                  />
                ))}
              </nav>
              <section className="cmp-pane" aria-label={b.long}>
                <header>
                  <h2>
                    {b.number} · {b.long}
                  </h2>
                  <span className="cmp-sync">
                    <Lock aria-hidden="true" />
                    Desplazamiento sincronizado
                  </span>
                </header>
                {pane("new", 1, inNew)}
              </section>
            </>
          )}
          <aside className="cmp-panel" aria-label="Cambios">
            {!!right.briefing?.length && to === news.length - 1 && (
              <section className="cmp-brief">
                <h2>Lo que importa</h2>
                <p>Resumen del Agente: lo que propone la contraparte</p>
                <ol>
                  {right.briefing.map((point, i) => (
                    <li key={i}>
                      <b>{i + 1}</b>
                      <span>
                        {point.text} <small>{point.clause}</small>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            <div className="cmp-count">
              <h2>
                {plural(changes.length, "cambio")} ·{" "}
                {plural(substantive, "sustantivo")}
              </h2>
              <span>
                {changes.filter((c) => reviewed.includes(c.id)).length} de{" "}
                {changes.length} revisados
              </span>
              <Checkbox
                label="Ocultar cambios de formato"
                checked={hideFormat}
                onChange={(e) => hide(e.target.checked)}
              />
            </div>
            <ol
              className="cmp-list"
              ref={list}
              onScroll={measure}
              aria-label="Cambios de texto y formato"
            >
              {changes.map((c) => (
                <ChangeRow
                  key={c.id}
                  change={c}
                  checked={reviewed.includes(c.id)}
                  current={c.id === focus}
                  toggle={() => toggle(c.id)}
                  choose={() => {
                    reveal(c.id);
                    const target = document.getElementById(c.id);
                    if (target) target.tabIndex = -1;
                    target?.focus({ preventScroll: true });
                  }}
                />
              ))}
            </ol>
            <footer>
              <b>
                Cambios {shown[0]}–{Math.min(shown[1], changes.length)} de{" "}
                {changes.length}
              </b>
              <span>
                {shown[1] >= changes.length
                  ? "Fin de la lista"
                  : `Desplaza para ver ${changes.length - shown[1]} más ↓`}
              </span>
            </footer>
          </aside>
        </div>
      )}
    </div>
  );
}

function ChangeRow({
  change: c,
  checked,
  current,
  toggle,
  choose,
}: {
  change: Change;
  checked: boolean;
  current: boolean;
  toggle: () => void;
  choose: () => void;
}) {
  return (
    <li data-current={current || undefined}>
      <Checkbox
        label={`Revisado: ${typeName[c.type]} ${c.clause}`}
        hideLabel
        checked={checked}
        onChange={toggle}
      />
      <a
        href={"#" + c.id}
        onClick={(e) => {
          e.preventDefault();
          history.replaceState(history.state, "", "#" + c.id);
          choose();
        }}
      >
        <b data-type={tone(c.type)}>{typeName[c.type]}</b>
        <small>{c.clause}</small>
        {c.type === "replaced" ? (
          <>
            <span data-before>Antes: {c.before}</span>
            <span>Ahora: {c.after}</span>
          </>
        ) : c.type === "deleted" ? (
          <span data-before>Antes: «{c.before}»</span>
        ) : (
          <span>{c.after}</span>
        )}
      </a>
    </li>
  );
}

export function CompareScreen() {
  const { me } = useFirm();
  const { list, get, id, tab, sub, query, p } = useApp();
  const docs = list("doc");
  const phone = useMedia("(max-width: 768px)");
  const fallback =
    docs.find((d) => d.versions?.length) ?? docs.find((d) => d.text);
  const left = (get(id) as Document | undefined) ?? fallback;
  if (!left)
    return (
      <div className="cmp">
        <header className="cmp-bar">
          <h1>Comparar</h1>
        </header>
        <div className="cmp-state">
          <EmptyState
            icon={Files}
            title="Aún no hay documentos que comparar"
            action={
              <Button onClick={() => go("/library")}>Ir a Documentos</Button>
            }
          >
            Sube o crea un documento y compáralo con otra versión.
          </EmptyState>
        </div>
      </div>
    );
  const right = (get(tab) as Document | undefined) ?? left;
  const index =
    sub !== undefined
      ? Number(sub)
      : right.id !== left.id
        ? -1
        : (left.versions?.length ?? 0) - 1;
  const inline = query.get("view") === "inline";
  const newer = query.has("to") ? Number(query.get("to")) : undefined;
  if (phone) {
    const olds = versionsOf(left),
      news = versionsOf(right);
    const a = olds[index < 0 ? olds.length - 1 : index]!,
      b = news[newer ?? -1] ?? news.at(-1)!;
    const name = (v: CompareVersion) => v.number + " " + v.short;
    const why = missingText(left, a) ?? missingText(right, b);
    return (
      <PhoneCompare
        result={why ? undefined : compare(a, b)}
        blocked={why?.body}
        from={name(a)}
        to={name(b)}
      />
    );
  }
  const address = (other: string, i: number, view = inline, next = newer) => {
    const search = new URLSearchParams();
    if (view) search.set("view", "inline");
    if (next !== undefined) search.set("to", String(next));
    const q = search.toString();
    go(`/compare/${left.id}/${other}/${i}` + (q && "?" + q));
  };
  const canExport = canEdit(p.role, p.external);
  return (
    <CompareView
      key={`${left.id}:${right.id}:${index}:${newer}`}
      left={left}
      right={right}
      index={index}
      newer={newer}
      onRight={(i) => address(right.id, index, inline, i)}
      inline={inline}
      canExport={canExport}
      onSide={(i) =>
        address(right.id, i === (left.versions?.length ?? 0) ? -1 : i)
      }
      onView={(v) => address(right.id, index, v)}
      onExport={(a, b) => {
        // The one gate of this write; the server repeats it.
        if (!canEdit(p.role, p.external)) return;
        const json = redline(a, b, p.name, Date.now(), me?.id);
        const copy = row("doc", "Redline · " + right.name, {
          matter: right.matter,
          json,
          text: b.text,
          tag: "Seguimiento",
          baseline: 0,
          // Rejecting everything goes back to the older text.
          versions: [
            {
              name: right.name,
              text: a.text,
              json: a.json,
              author: p.name,
              label: "Inicio del seguimiento",
              at: a.at,
            },
          ],
        });
        save(copy, "Redline creado");
        visit(copy);
      }}
      onUpload={async (files) => {
        if (!canExport) return;
        const [made] = await importFiles(files, left.matter);
        if (made) address(made, -1);
      }}
    />
  );
}

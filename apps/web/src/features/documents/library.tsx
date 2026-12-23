/** Every document of the firm: by folder, by name and by content. */
import {
  ChevronDown,
  ChevronRight,
  CloudOff,
  Copy,
  FileUp,
  Folder,
  History,
  LayoutTemplate,
  MessageCircle,
  FolderInput,
  Table2,
  Tag as TagIcon,
  Trash2,
  Upload,
  X,
  ArrowDown,
  Eye,
} from "lucide-react";
import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import type { Document, Matter } from "../../contracts";
import {
  Button,
  Checkbox,
  DocumentStatus,
  FilterChip,
  IconButton,
  Menu,
  MenuItem,
  SearchField,
  SkeletonRows,
  Tag,
} from "@/shared/ui";
import { rove } from "../matters";
import {
  accepted,
  fileKind,
  filterDocs,
  matches,
  modifiedOptions,
  searchPassages,
  stageOf,
  typeCounts,
  versionOf,
  versionRows,
  type Filters,
} from "./model";

export type LibraryProps = {
  /** Already without the trash and without what this person may not read. */
  docs: Document[];
  matters: Matter[];
  /** Matters listed as folders in the tree. */
  folders: Matter[];
  now: number;
  status: "ready" | "loading" | "error";
  readOnly: boolean;
  /** Set for a person who only reads one matter. */
  guest?: { matter: string; owner: string };
  /** The matter folder open, or `recent`. */
  folder?: string;
  query: string;
  filters: Filters;
  selected: string[];
  expanded: string[];
  /** Id of the document shown in the preview panel. */
  previewing?: string;
  on: {
    query: (q: string) => void;
    filters: (f: Filters) => void;
    select: (ids: string[]) => void;
    expand: (ids: string[]) => void;
    preview: (id: string) => void;
    open: (doc: Document) => void;
    read: (doc: Document, page: number) => void;
    upload: (files: File[]) => void;
    retry: () => void;
    move: (ids: string[], matter: string) => void;
    tag: (ids: string[], tag: string) => void;
    review: (ids: string[]) => void;
    ask: (ids: string[]) => void;
    remove: (ids: string[]) => void;
    requestAccess?: () => void;
  };
};

const tags = ["Audiencia", "Contrato", "Prueba", "Pendiente"];
const day = (at: number) =>
  new Date(at).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const moment = (at: number) =>
  day(at) +
  ", " +
  new Date(at).toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

export const Language = ({ code }: { code?: string }) =>
  code && !code.startsWith("es") ? (
    <Tag info>{code.slice(0, 2).toUpperCase()}</Tag>
  ) : null;

export function Stage({ doc }: { doc: Document }) {
  const stage = stageOf(doc);
  return stage ? <DocumentStatus status={stage} short /> : null;
}

function Tree({ folders, folder }: { folders: Matter[]; folder?: string }) {
  const link = (
    href: string,
    at: string | undefined,
    Icon: typeof Folder,
    text: string,
  ) => (
    <a href={href} aria-current={folder === at ? "page" : undefined}>
      <Icon aria-hidden="true" />
      <span>{text}</span>
    </a>
  );
  return (
    <nav className="dc-tree" aria-label="Carpetas">
      {link("/library", undefined, Copy, "Todos")}
      {link("/library?view=recent", "recent", History, "Recientes")}
      <h2>Expedientes</h2>
      {folders.map((m) => (
        <span key={m.id}>
          {link(
            "/library?matter=" + m.id,
            m.id,
            Folder,
            m.folderName ?? m.name,
          )}
        </span>
      ))}
      <hr />
      {link(
        "/firm/templates",
        "templates",
        LayoutTemplate,
        "Plantillas del despacho",
      )}
      {link("/library?view=trash", "trash", Trash2, "Papelera")}
    </nav>
  );
}

export function Library(props: LibraryProps) {
  const { docs, matters, now, readOnly, guest, query, filters, on } = props;
  const [dragging, drag] = useState(0);
  const depth = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const matterName = (id?: string) => {
    const m = matters.find((x) => x.id === id);
    return m?.short ?? m?.name ?? "";
  };
  const scoped = docs.filter((d) =>
    props.folder === "recent"
      ? now - d.at <= 7 * 86_400_000
      : !props.folder || d.matter === props.folder,
  );
  const searching = !!query.trim();
  const found = searchPassages(filterDocs(scoped, filters, now), query);
  const listed = filterDocs(scoped, filters, now)
    .filter(
      (d) =>
        !searching ||
        found.groups.some((g) => g.doc.id === d.id) ||
        matches(d.name, query),
    )
    .toSorted((a, b) => b.at - a.at);
  // Matches by content come first, by how many they hold.
  const rank = found.groups.map((g) => g.doc.id);
  const rows = searching
    ? listed.toSorted(
        (a, b) =>
          (rank.indexOf(a.id) + 1 || 1e6) - (rank.indexOf(b.id) + 1 || 1e6),
      )
    : listed;
  const selected = props.selected.filter((id) => rows.some((d) => d.id === id));
  const narrow = !!props.previewing;
  const filtering =
    filters.types.length +
      filters.matters.length +
      filters.people.length +
      (filters.modified ? 1 : 0) >
    0;
  const pick = () => input.current?.click();
  const set = (patch: Partial<Filters>) => on.filters({ ...filters, ...patch });

  const unique = (values: (string | undefined)[]) =>
    [...new Set(values)].filter((v): v is string => !!v);
  const inMatters = unique(docs.map((d) => d.matter));
  const types = typeCounts(scoped);
  const chips = (
    <div className="dc-chips">
      {narrow && !guest && (
        <Menu
          label="Carpeta"
          trigger={(p) => (
            <button type="button" className="ui-chip dc-strong" {...p}>
              {matterName(props.folder) || "Todos los documentos"}
              <ChevronDown aria-hidden="true" />
            </button>
          )}
        >
          <MenuItem onClick={() => set({ matters: [] })}>
            Todos los documentos
          </MenuItem>
          {props.folders.map((m) => (
            <MenuItem key={m.id} onClick={() => set({ matters: [m.id] })}>
              {m.folderName ?? m.name}
            </MenuItem>
          ))}
        </Menu>
      )}
      <FilterChip
        label="Tipo"
        options={types.map(([t]) => t)}
        counts={types.map(([, n]) => n)}
        selected={filters.types}
        set={(v) => set({ types: v })}
      />
      {!guest && (
        <>
          <FilterChip
            label="Expediente"
            options={inMatters.map(matterName)}
            selected={filters.matters.map(matterName)}
            set={(v) =>
              set({
                matters: inMatters.filter((id) => v.includes(matterName(id))),
              })
            }
          />
          <FilterChip
            label="Persona"
            options={unique(docs.map((d) => d.owner))}
            selected={filters.people}
            set={(v) => set({ people: v })}
          />
        </>
      )}
      <FilterChip
        label="Modificado"
        options={modifiedOptions}
        selected={filters.modified ? [filters.modified] : []}
        set={(v) => set({ modified: v.at(-1) ?? "" })}
      />
      {!narrow && props.status === "ready" && (
        <p className="dc-count" data-found={searching || undefined}>
          {searching
            ? found.total +
              (found.total === 1 ? " pasaje en " : " pasajes en ") +
              found.groups.length +
              (found.groups.length === 1 ? " documento" : " documentos")
            : rows.length +
              (rows.length === 1 ? " documento" : " documentos") +
              (guest ? " compartidos contigo" : "")}
        </p>
      )}
    </div>
  );

  const bulk = (
    <div className="dc-bulk" role="toolbar" aria-label="Selección">
      <IconButton
        label="Quitar selección"
        icon={X}
        onClick={() => on.select([])}
      />
      <b>
        {selected.length}{" "}
        {selected.length === 1 ? "seleccionado" : "seleccionados"}
      </b>
      <Menu
        label="Mover a"
        trigger={(p) => (
          <Button icon={FolderInput} {...p}>
            Mover
          </Button>
        )}
      >
        {matters
          .filter((m) => !m.archived)
          .map((m) => (
            <MenuItem key={m.id} onClick={() => on.move(selected, m.id)}>
              {m.name}
            </MenuItem>
          ))}
      </Menu>
      <Menu
        label="Etiquetar"
        trigger={(p) => (
          <Button icon={TagIcon} {...p}>
            Etiquetar
          </Button>
        )}
      >
        {tags.map((tag) => (
          <MenuItem key={tag} onClick={() => on.tag(selected, tag)}>
            {tag}
          </MenuItem>
        ))}
      </Menu>
      <Button icon={Table2} onClick={() => on.review(selected)}>
        Revisar en tabla
      </Button>
      <Button icon={MessageCircle} onClick={() => on.ask(selected)}>
        Preguntar al agente
      </Button>
      <Button
        className="dc-remove"
        icon={Trash2}
        onClick={() => on.remove(selected)}
      >
        Eliminar
      </Button>
    </div>
  );

  const toggle = (id: string, list: string[], done: (ids: string[]) => void) =>
    done(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const keys = (e: KeyboardEvent<HTMLElement>) => {
    const id = (e.target as HTMLElement).dataset.row;
    if (id && !readOnly && e.key === " ") {
      e.preventDefault();
      toggle(id, selected, on.select);
    } else if (id && !readOnly && e.key === "Delete") {
      e.preventDefault();
      on.remove(selected.includes(id) ? selected : [id]);
    } else rove(e);
  };
  const columns = guest ? 7 : narrow ? 4 : 7;

  const table = (
    <table
      className="dc-table dc-list"
      data-narrow={narrow || undefined}
      data-guest={guest ? "" : undefined}
      aria-busy={props.status === "loading" || undefined}
      onKeyDown={keys}
    >
      <thead>
        <tr>
          <th>
            {!readOnly && (
              <Checkbox
                label="Seleccionar todos"
                hideLabel
                checked={rows.length > 0 && selected.length === rows.length}
                mixed={selected.length > 0 && selected.length < rows.length}
                onChange={(e) =>
                  on.select(e.target.checked ? rows.map((d) => d.id) : [])
                }
              />
            )}
          </th>
          <th>Nombre</th>
          {!narrow && <th>Expediente</th>}
          {!narrow && <th className="dc-type">Tipo</th>}
          <th className="dc-ver">Ver.</th>
          <th>Estado</th>
          {!narrow && (
            <th aria-sort={searching ? undefined : "descending"}>
              Modificado
              {!searching && <ArrowDown aria-hidden="true" />}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {props.status === "loading" ? (
          <SkeletonRows rows={12} widths={[16, 32, 280, null, 140, 72, 96]} />
        ) : (
          rows.flatMap((d) => {
            const versions = versionOf(d) > 1;
            const open = props.expanded.includes(d.id);
            const checked = selected.includes(d.id);
            const group = searching
              ? found.groups.find((g) => g.doc.id === d.id)
              : undefined;
            const all = !!group && props.expanded.includes("all:" + d.id);
            const passages = group?.passages.slice(0, all ? undefined : 3);
            const rest =
              (group?.passages.length ?? 0) - (passages?.length ?? 0);
            return [
              <tr
                key={d.id}
                data-selected={
                  checked || props.previewing === d.id || undefined
                }
                data-group={group ? "" : undefined}
              >
                <td>
                  {!readOnly && (
                    <Checkbox
                      label={"Seleccionar " + d.name}
                      hideLabel
                      checked={checked}
                      onChange={() => toggle(d.id, selected, on.select)}
                    />
                  )}
                </td>
                <td className="dc-name">
                  {(versions && !searching) || group ? (
                    <button
                      type="button"
                      className="dc-twist"
                      aria-label={
                        (group ? "Pasajes de " : "Versiones de ") + d.name
                      }
                      aria-expanded={group ? true : open}
                      onClick={() =>
                        !group && toggle(d.id, props.expanded, on.expand)
                      }
                    >
                      {open || group ? (
                        <ChevronDown aria-hidden="true" />
                      ) : (
                        <ChevronRight aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    <span className="dc-twist" />
                  )}
                  <Tag>{fileKind(d.name)}</Tag>
                  <button
                    type="button"
                    className="dc-open"
                    data-row={d.id}
                    onClick={() => on.preview(d.id)}
                    onDoubleClick={() => on.open(d)}
                  >
                    {d.name}
                  </button>
                  <Language code={d.language} />
                </td>
                {!narrow && <td>{matterName(d.matter)}</td>}
                {!narrow && <td className="dc-type">{d.docType}</td>}
                <td className="dc-ver">v{versionOf(d)}</td>
                <td>
                  <Stage doc={d} />
                </td>
                {!narrow && <td>{day(d.at)}</td>}
              </tr>,
              ...(open && versions && !searching
                ? versionRows(d).map((v) => (
                    <tr key={d.id + v.number} className="dc-version">
                      <td />
                      <td colSpan={columns - 1}>
                        <div>
                          <span>v{v.number}</span>
                          <span>
                            {v.note}
                            {v.current && " · actual"}
                          </span>
                          {!narrow && <span>{v.who}</span>}
                          <span>{moment(v.at)}</span>
                        </div>
                      </td>
                    </tr>
                  ))
                : []),
              ...(passages ?? []).map((p, i) => (
                <tr key={d.id + "p" + i} className="dc-passage">
                  <td />
                  <td colSpan={columns - 1}>
                    <button type="button" onClick={() => on.read(d, p.page)}>
                      <span>
                        {p.before}
                        <mark>{p.hit}</mark>
                        {p.after}
                      </span>
                      <small>{p.place}</small>
                    </button>
                  </td>
                </tr>
              )),
              ...(rest > 0
                ? [
                    <tr key={d.id + "more"} className="dc-more">
                      <td />
                      <td colSpan={columns - 1}>
                        <button
                          type="button"
                          onClick={() =>
                            on.expand([...props.expanded, "all:" + d.id])
                          }
                        >
                          Ver {rest} {rest === 1 ? "pasaje" : "pasajes"} más en
                          este documento
                        </button>
                      </td>
                    </tr>,
                  ]
                : []),
            ];
          })
        )}
      </tbody>
    </table>
  );

  const empty = !docs.length && props.status === "ready";
  const files = (e: DragEvent) => e.dataTransfer.types.includes("Files");
  return (
    <div className="dc-page" data-guest={guest ? "" : undefined}>
      {guest ? (
        <p className="dc-guest">
          <Eye aria-hidden="true" />
          <span>
            Invitado en {guest.matter}: puedes leer lo compartido. No puedes
            subir, editar ni descargar.
          </span>
          <Button size="compact" onClick={on.requestAccess}>
            Pedir acceso a {guest.owner}
          </Button>
        </p>
      ) : (
        !narrow && <Tree folders={props.folders} folder={props.folder} />
      )}
      <div
        className="dc-main"
        onDragEnter={(e) => {
          if (readOnly || !files(e)) return;
          depth.current++;
          drag(e.dataTransfer.items.length);
        }}
        onDragOver={(e) => {
          if (files(e)) e.preventDefault();
        }}
        onDragLeave={() => {
          if (depth.current && !--depth.current) drag(0);
        }}
        onDrop={(e) => {
          e.preventDefault();
          depth.current = 0;
          drag(0);
          if (!readOnly) on.upload(Array.from(e.dataTransfer.files));
        }}
      >
        {selected.length > 0 ? (
          bulk
        ) : (
          <>
            <div className="dc-tools">
              <SearchField
                className="dc-search"
                label="Buscar por nombre o contenido"
                value={query}
                set={on.query}
              />
              {searching && (
                <Button variant="ghost" onClick={() => on.query("")}>
                  Limpiar búsqueda
                </Button>
              )}
              {!readOnly && (
                <Button
                  variant={narrow ? "secondary" : "primary"}
                  icon={Upload}
                  onClick={pick}
                >
                  Subir
                </Button>
              )}
            </div>
            {!empty && chips}
          </>
        )}
        {!readOnly && (
          <input
            ref={input}
            type="file"
            multiple
            hidden
            aria-label="Subir archivos"
            accept={accepted}
            onChange={(e) => {
              on.upload(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        )}
        {props.status === "error" ? (
          <div className="dc-state" role="alert">
            <CloudOff aria-hidden="true" />
            <b>No pudimos cargar tus documentos</b>
            <p>
              Tus archivos siguen guardados. Revisa la conexión y vuelve a
              intentarlo.
            </p>
            <Button onClick={on.retry}>Reintentar</Button>
          </div>
        ) : empty ? (
          <div className="dc-state dc-drop">
            <FileUp aria-hidden="true" />
            <p>Arrastra aquí contratos, escritos o pruebas en PDF o DOCX.</p>
            {!readOnly && (
              <Button onClick={pick}>Elegir archivos del equipo</Button>
            )}
          </div>
        ) : (
          <>
            {table}
            {props.status === "ready" && !rows.length && (
              <div className="dc-state">
                <b>Sin resultados</b>
                <p>Ningún documento coincide con la búsqueda o los filtros.</p>
                {(filtering || searching) && (
                  <Button
                    onClick={() => {
                      on.query("");
                      on.filters({
                        types: [],
                        matters: [],
                        people: [],
                        modified: "",
                      });
                    }}
                  >
                    Quitar filtros
                  </Button>
                )}
              </div>
            )}
          </>
        )}
        {dragging > 0 && (
          <div className="dc-over" aria-hidden="true">
            <div>
              <Upload />
              <b>
                Suelta {dragging} {dragging === 1 ? "archivo" : "archivos"} para
                subirlos
              </b>
              <p>Elegirás el expediente antes de guardarlos.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

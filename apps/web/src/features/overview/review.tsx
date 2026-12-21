import { ReadButton } from "./reader";
import { useView } from "./view";
import { askText, isCurrent } from "./store";
import { useState, useRef, useEffect } from "react";
import { diffWordsWithSpace } from "diff";
import { Plus, Download, X, ArrowRight } from "lucide-react";
import { useApp, visit, save, update, toast } from "./store";
import {
  fold,
  dateLabel,
  extract,
  evaluate,
  lines,
  row,
  type Item,
} from "./model";
import { A, Header, Picker, Rows, Btn, Field, Multi, Find, Modal } from "./ui";
import { csv, importFiles } from "./files";
import { Chat } from "./assistant";
export function Compare({ selection }: { selection?: string[] }) {
  const app = useApp();
  const { list, get } = app;
  const [id, tab, sub] = selection || [app.id, app.tab, app.sub];
  const docs = list("doc").filter((d) => d.text);
  const [left, l] = useState(
    id || docs.find((d) => d.versions?.length)?.id || docs[0]?.id,
  );
  const [right, r] = useState(tab || left);
  const a = get(left),
    b = get(right);
  const [idx, index] = useState(
      sub !== undefined
        ? Number(sub)
        : tab && tab !== id
          ? -1
          : a?.versions?.length
            ? 0
            : -1,
    ),
    [mode, view] = useState("Unificada"),
    [decisions, set] = useState<Record<number, boolean>>({}),
    [filter, change] = useState("Todo"),
    [pending, onlyPending] = useState(false);
  useEffect(() => {
    if (selection) return;
    function follow() {
      const hash = location.hash;
      if (!hash || hash === "#main-content") return;
      const target =
        /^#change\d+$/.test(hash) && document.getElementById(hash.slice(1));
      if (!target)
        return toast("No se encontró el cambio en esta comparación.");
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "center" });
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [selection]);
  const old = (idx < 0 ? a?.text : a?.versions?.[idx]?.text) || "",
    fresh = b?.text || "";
  const diff = diffWordsWithSpace(old, fresh, {
    timeout: 350,
    maxEditLength: 12000,
  });
  const changes = diff?.filter((x) => x.added || x.removed) || [];
  return (
    <>
      {!selection && (
        <Header title="Comparar versiones">
          <A to="/library">Biblioteca</A>
        </Header>
      )}
      <section className="stack comparison">
        <div className="pair">
          <label>
            Original
            <Picker
              kind="doc"
              value={left}
              onChange={(x) => {
                l(x);
                index(-1);
                set({});
              }}
              data={docs}
              empty=""
            />
            <select
              aria-label="Versión"
              value={idx}
              onChange={(e) => {
                index(Number(e.target.value));
                set({});
              }}
            >
              <option value="-1">Actual</option>
              {a?.versions?.map((v, i) => (
                <option key={i} value={i}>
                  v{i + 1} · {dateLabel(v.at)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Revisión
            <Picker
              kind="doc"
              value={right}
              data={docs}
              onChange={(x) => {
                r(x);
                set({});
              }}
              empty=""
            />
            <label className="upload outline">
              Subir DOCX o TXT
              <input
                type="file"
                accept=".docx,.txt"
                onChange={async (e) => {
                  const [id] = await importFiles(
                    Array.from(e.target.files || []),
                  );
                  if (id) {
                    r(id);
                    set({});
                  }
                }}
              />
            </label>
          </label>
        </div>
        <div className="between">
          <div className="flex">
            {["Unificada", "Paralela"].map((m) => (
              <Btn key={m} aria-pressed={mode === m} onClick={() => view(m)}>
                {m}
              </Btn>
            ))}
            <select
              aria-label="Tipo de cambio"
              value={filter}
              onChange={(e) => change(e.target.value)}
            >
              <option>Todo</option>
              <option>Inserciones</option>
              <option>Eliminaciones</option>
            </select>
            <Btn aria-pressed={pending} onClick={() => onlyPending(!pending)}>
              Solo pendientes · {changes.length - Object.keys(decisions).length}
            </Btn>
          </div>
          <Btn
            className="primary"
            disabled={app.p.role === "Lector" || !diff || !changes.length}
            onClick={() => {
              const d = row("doc", "Conciliado · " + b!.name, {
                matter: b?.matter,
                text: diff!
                  .filter((x, i) =>
                    x.added
                      ? decisions[i] !== false
                      : x.removed
                        ? decisions[i] === false
                        : true,
                  )
                  .map((x) => x.value)
                  .join(""),
              });
              save(d, "Versión creada");
              visit(d);
            }}
          >
            Crear copia con cambios aceptados y pendientes
          </Btn>
        </div>
        {!diff ? (
          "La comparación supera el límite local. Prueba con fragmentos más cortos."
        ) : (
          <>
            <small>
              {changes.length} fragmentos modificados ·{" "}
              {Object.keys(decisions).length} revisados
            </small>
            <nav className="changeJump" aria-label="Recorrer diferencias">
              <small>Ir al cambio</small>
              {diff
                .map((x, i) => ({ x, i }))
                .filter(
                  ({ x, i }) =>
                    (x.added || x.removed) &&
                    (!pending || decisions[i] === undefined) &&
                    filter !== (x.added ? "Eliminaciones" : "Inserciones"),
                )
                .map(({ x, i }, n) => (
                  <a key={i} href={"#change" + i} title={x.value.slice(0, 95)}>
                    {n + 1} · {x.added ? "+" : "−"}{" "}
                    {x.value.trim().slice(0, 22) || "Espacio"}
                  </a>
                ))}
            </nav>
            <div
              className={
                mode === "Paralela" ? "comparisonPages pair" : "comparisonPages"
              }
            >
              {(mode === "Paralela" ? ["old", "new"] : ["both"]).map((s) => (
                <article key={s} className="pre paper readerPaper">
                  {diff.map((x, i) =>
                    x.added
                      ? s !== "old" &&
                        filter !== "Eliminaciones" && (
                          <ins
                            key={i}
                            id={"change" + i}
                            data-accepted={decisions[i]}
                          >
                            {x.value}
                          </ins>
                        )
                      : x.removed
                        ? s !== "new" &&
                          filter !== "Inserciones" && (
                            <del
                              key={i}
                              id={"change" + i}
                              data-accepted={decisions[i]}
                            >
                              {x.value}
                            </del>
                          )
                        : x.value,
                  )}
                </article>
              ))}
            </div>
            {diff.map(
              (x, i) =>
                (!pending || decisions[i] === undefined) &&
                (x.added || x.removed) &&
                filter !== (x.added ? "Eliminaciones" : "Inserciones") && (
                  <div key={i} className="between line">
                    <a href={"#change" + i}>
                      {x.added ? "Añadir" : "Retirar"} · {x.value.slice(0, 95)}
                    </a>
                    <div className="flex">
                      {[true, false].map((t) => (
                        <Btn
                          key={String(t)}
                          aria-pressed={decisions[i] === t}
                          onClick={() => {
                            const next = { ...decisions };
                            if (next[i] === t) delete next[i];
                            else next[i] = t;
                            set(next);
                          }}
                        >
                          {t ? "Aceptar" : "Rechazar"}
                        </Btn>
                      ))}
                    </div>
                  </div>
                ),
            )}
          </>
        )}
      </section>
    </>
  );
}
export function Reviews() {
  const { list, id, current, tab, get } = useApp();
  const [q, set] = useView<string>("list", "");
  return (
    <>
      <Header
        title={current?.name || "Revisión en tabla"}
        back={id ? ["/reviews", "Revisiones"] : undefined}
      >
        {!id && (
          <A className="primary" to="/reviews/new">
            <Plus />
            Nueva revisión
          </A>
        )}
      </Header>
      {current?.kind === "review" ? (
        <Matrix d={current} />
      ) : (
        <section className="stack">
          {id === "new" ? (
            <NewReview initial={tab} />
          ) : (
            <>
              <h2>Revisiones guardadas</h2>
              <Find hint="Buscar revisión o expediente" value={q} set={set} />
              <Rows
                items={list("review").filter((d) =>
                  fold(
                    [d.name, get(d.matter)?.name, d.columns?.join(" ")].join(
                      " ",
                    ),
                  ).includes(fold(q.trim())),
                )}
              />
              <p>
                Compara condiciones entre contratos o aplica una guía a varias
                versiones.
              </p>
              <A to="/guides">
                Abrir guías de revisión <ArrowRight />
              </A>
            </>
          )}
        </section>
      )}
    </>
  );
}
function NewReview({ initial }: { initial?: string }) {
  const { list, get } = useApp();
  const [matter, choose] = useState(
    get(initial)?.kind === "case" ? initial || "" : "",
  );
  const [ids, set] = useState<string[]>([]);
  const [template, apply] = useState(
    ["guide", "tool"].includes(get(initial)?.kind || "") ? initial || "" : "",
  );
  const guide = get(template);
  return (
    <form
      className="stack narrow"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (!ids.length) return toast("Selecciona los documentos");
        const d = row("review", String(f.get("name")), {
          matter,
          ids,
          columns: lines(String(f.get("columns"))),
          tag: guide?.kind === "guide" ? "Guía" : "Tabla",
          parent: template,
          access: String(f.get("access")),
          format: String(f.get("format")),
          type: f.has("group") ? "Carpeta" : "Documento",
          owner: String(f.get("owner")),
        });
        save(d, "Revisión creada");
        visit(d);
      }}
    >
      <Field
        name="name"
        title="Nombre de la revisión"
        required
        value={guide?.name}
      />
      <div className="pair">
        <label>
          Expediente
          <Picker
            kind="case"
            value={matter}
            onChange={(x) => {
              choose(x);
              set([]);
            }}
            empty="Independiente"
          />
        </label>
        <label>
          Guía o herramienta
          <Picker
            kind="guide"
            data={[
              ...list("guide"),
              ...list("tool").filter((x) => x.tag === "Tabular"),
            ]}
            value={template}
            onChange={apply}
            empty="Desde cero"
          />
        </label>
      </div>
      <Field
        key={template}
        title="Una columna o regla por línea"
        area
        name="columns"
        required
        value={
          guide?.text || "Vigencia\nRenovación\nPenalización\nJurisdicción"
        }
      />
      <div className="pair">
        <Field
          title="Modelo simulado"
          name="format"
          options={["Jurídico", "Detallado"]}
        />
        <Field title="Acceso" name="access" options={["Privado", "Despacho"]} />
      </div>
      <Field
        name="owner"
        title="Responsable"
        options={list("member").map((m) => m.name)}
      />
      <Multi
        items={list("doc").filter((d) => !matter || d.matter === matter)}
        selected={ids}
        set={set}
      />
      <label>
        <input type="checkbox" name="group" /> Agrupar por carpeta
      </label>
      <button className="primary">Crear revisión</button>
    </form>
  );
}
function formatResult(text: string, rule: string) {
  const fmt = rule.split(" · ")[1];
  if (text === "Sin evidencia") return text;
  const pattern: Record<string, RegExp> = {
    Porcentaje: /[0-9.,]+\s*%/,
    Número: /[0-9.,]+/,
    Moneda: /MXN|USD|EUR|pesos|dólares/i,
    Importe: /[$€]?[0-9][0-9.,]+\s*(?:MXN|USD|EUR|pesos|dólares)?/i,
    Fecha: /\d{1,2}(?: de \w+ de |[/-]\d{1,2}[/-])\d{4}/,
  };
  if (fmt === "Lista") return "• " + text.split(";").join("\n• ");
  if (fmt === "Sí/No") return /\b(no|sin)\b/i.test(text) ? "No" : "Sí";
  if (fmt === "Etiqueta") return "Por clasificar";
  return pattern[fmt] ? text.match(pattern[fmt])?.[0] || "Sin evidencia" : text;
}
function Matrix({ d }: { d: Item }) {
  const { get, list, p } = useApp();
  const readOnly = p.role === "Lector";
  const [column, editColumn] = useState<number>();
  const [selected, pick] = useState(""),
    [q, set] = useView<string>("q", ""),
    [chat, show] = useState(false),
    [running, run] = useState(false),
    [risk, limit] = useView<string>("risk", "Todos"),
    [adding, add] = useState(false);
  const columns = d.columns || [],
    ids = d.ids || [];
  const files = d.copies || list("doc").filter((x) => ids.includes(x.id));
  const docs =
    d.type === "Carpeta"
      ? files
          .filter(
            (f, i) =>
              files.findIndex(
                (v) => (v.parent || v.id) === (f.parent || f.id),
              ) === i,
          )
          .map((f) =>
            f.parent
              ? {
                  ...f,
                  name: get(f.parent)?.name || f.name,
                  text: files
                    .filter((t) => t.parent === f.parent)
                    .map((t) => t.text)
                    .join("\n"),
                }
              : f,
          )
      : files;
  const key = (doc: Item, i: number) => doc.id + ":" + i;
  const content = (doc: Item, i: number) =>
    d.cells?.[key(doc, i)] ??
    (d.copies
      ? formatResult(extract(doc.text || "", columns[i]), columns[i])
      : "Pendiente");
  const flag = (doc: Item, i: number) => evaluate(columns[i], content(doc, i));
  const active = docs.find((doc) => doc.id === selected.split(":")[0]),
    idx = Number(selected.split(":")[1]);
  const visible = docs.filter(
    (doc) =>
      (!q ||
        fold(
          [
            doc.name,
            doc.text,
            ...columns.map(
              (_, i) =>
                content(doc, i) +
                " " +
                (d.cells?.[key(doc, i) + "-note"] || ""),
            ),
          ].join(" "),
        ).includes(fold(q.trim()))) &&
      (risk === "Todos" || columns.some((_, i) => flag(doc, i) === risk)),
  );
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function cancel() {
    window.clearTimeout(timer.current);
    run(false);
    toast("Se canceló el análisis. Se conservan las correcciones.");
  }
  async function execute() {
    if (
      (d.checked?.length || Object.keys(d.cells || {}).length) &&
      !(await askText(
        "¿Sustituir las correcciones, comentarios y verificaciones de esta revisión?",
        "",
        true,
      ))
    )
      return;
    pick("");
    run(true);
    timer.current = window.setTimeout(() => {
      if (!isCurrent(d)) {
        run(false);
        toast("La revisión cambió. Vuelve a revisar antes de ejecutar.");
        return;
      }
      update(
        d.id,
        {
          copies: list("doc").filter((x) => ids.includes(x.id)),
          checked: [],
          cells: {},
        },
        "Análisis simulado completado",
      );
      run(false);
    }, 500);
  }
  return (
    <section className="stack">
      <div className="between">
        <div className="flex">
          <Find value={q} set={set} />
          <select
            aria-label="Riesgo"
            value={risk}
            onChange={(e) => limit(e.target.value)}
          >
            {[
              "Todos",
              "Inaceptable",
              "Negociar",
              "Requiere revisión",
              "Aceptable",
              "Ausente",
            ].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          {(risk !== "Todos" || q) && (
            <Btn
              onClick={() => {
                limit("Todos");
                set("");
              }}
            >
              Limpiar filtros
            </Btn>
          )}
          <Btn aria-expanded={adding} onClick={() => add(!adding)}>
            Documentos · {ids.length}
          </Btn>
          <Btn onClick={() => editColumn(columns.length)}>+ Columna</Btn>
        </div>
        <div className="flex">
          <Btn
            label="Exportar CSV"
            onClick={() =>
              csv(d.name, [
                ["Documento", ...columns],
                ...visible.map((doc) => [
                  doc.name,
                  ...columns.map((_, i) => content(doc, i)),
                ]),
              ])
            }
          >
            <Download />
          </Btn>
          <Btn
            onClick={() => {
              save(
                row("tool", d.name, {
                  tag: "Tabular",
                  text: columns.join("\n"),
                }),
                "Plantilla guardada",
              );
            }}
          >
            Guardar plantilla
          </Btn>
          <Btn onClick={() => show(!chat)}>Chat</Btn>
          <Btn
            className="primary"
            disabled={readOnly || (!running && !ids.length)}
            onClick={running ? cancel : execute}
          >
            {running ? "Cancelar análisis" : "Ejecutar"}
          </Btn>
        </div>
      </div>
      {column !== undefined && (
        <Modal title="Criterio de revisión" exit={() => editColumn(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const values = [...columns];
              values[column] = [
                f.get("title"),
                f.get("format"),
                f.get("prompt"),
              ]
                .filter(Boolean)
                .join(" · ");
              const cells = Object.fromEntries(
                Object.entries(d.cells || {}).filter(
                  ([key]) =>
                    !key.endsWith(":" + column) &&
                    !key.endsWith(":" + column + "-note"),
                ),
              );
              update(
                d.id,
                {
                  columns: values,
                  cells,
                  checked: d.checked?.filter(
                    (key) => !key.endsWith(":" + column),
                  ),
                },
                "Criterio actualizado",
              );
              editColumn(undefined);
            }}
          >
            <Field
              title="Título o regla"
              name="title"
              value={columns[column]?.split(" · ")[0]}
              required
            />
            <Field
              title="Formato"
              name="format"
              options={[
                "Texto",
                "Lista",
                "Número",
                "Moneda",
                "Sí/No",
                "Fecha",
                "Etiqueta",
                "Porcentaje",
                "Importe",
              ]}
              value={columns[column]?.split(" · ")[1]}
            />
            <Field
              title="Instrucciones"
              name="prompt"
              area
              value={columns[column]?.split(" · ")[2]}
            />
            <button className="primary">Guardar columna</button>
          </form>
        </Modal>
      )}
      {adding && (
        <Multi
          items={list("doc").filter((x) => !d.matter || x.matter === d.matter)}
          selected={ids}
          set={(v) => {
            pick("");
            const retained = (k: string) => v.includes(k.split(":")[0]);
            const copies =
              d.copies &&
              v.flatMap((id) => {
                const doc = d.copies?.find((c) => c.id === id) || get(id);
                return doc ? [doc] : [];
              });
            update(d.id, {
              ids: v,
              copies,
              cells: Object.fromEntries(
                Object.entries(d.cells || {}).filter(([k]) => retained(k)),
              ),
              checked: d.checked?.filter(retained),
            });
          }}
        />
      )}
      <small>
        Extracción local por coincidencias · {d.access} · {d.format} ·{" "}
        {d.checked?.length || 0} celdas revisadas. Ejecutar de nuevo sustituye
        correcciones y toma las versiones actuales.
      </small>
      {!visible.length && (
        <p role="status">
          {ids.length
            ? "Sin coincidencias"
            : "Añade documentos para comenzar la revisión."}
        </p>
      )}
      <div className="work">
        <div className="scroll grow">
          <table>
            <thead>
              <tr>
                <th>Documento</th>
                {columns.map((c, i) => (
                  <th key={i}>
                    <Btn disabled={readOnly} onClick={() => editColumn(i)}>
                      {c.split("|")[0].split(" · ")[0]}
                    </Btn>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((doc) => (
                <tr key={doc.id}>
                  <td>
                    <A to={"/studio/" + doc.id}>{doc.name}</A>
                  </td>
                  {columns.map((c, i) => (
                    <td key={i}>
                      <button
                        className="cell"
                        aria-pressed={key(doc, i) === selected}
                        onClick={() => {
                          show(false);
                          pick(key(doc, i));
                        }}
                      >
                        {content(doc, i)}
                        <small
                          className={
                            flag(doc, i) === "Inaceptable" ? "danger" : ""
                          }
                        >
                          {d.checked?.includes(key(doc, i))
                            ? "✓ Verificado"
                            : d.copies
                              ? flag(doc, i)
                              : ""}
                        </small>
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {chat ? (
          <div className="side">
            <Chat
              initial={d.matter}
              chat={{ ...d, id: d.id + "-chat", kind: "chat" }}
              onQuote={(v) => toast(v)}
            />
          </div>
        ) : (
          active && (
            <article className="side stack">
              <div className="between">
                <b>{active.name}</b>
                <Btn label="Cerrar" onClick={() => pick("")}>
                  <X />
                </Btn>
              </div>
              <h3>{columns[idx]}</h3>
              <p>{content(active, idx)}</p>
              <small>
                Fundamento · coincidencia del término en la versión de{" "}
                {dateLabel(active.at)}
              </small>
              <blockquote>
                {extract(active.text || "", columns[idx])}
              </blockquote>
              <ReadButton
                label="Ver fuente completa"
                doc={
                  d.type === "Carpeta"
                    ? { name: active.name, text: active.text }
                    : active
                }
              />
              <Btn
                disabled={readOnly}
                onClick={async () => {
                  const v = await askText(
                    "Corregir resultado",
                    content(active, idx),
                  );
                  if (v && isCurrent(d))
                    update(d.id, {
                      checked: d.checked?.filter((k) => k !== selected),
                      cells: { ...d.cells, [selected]: v },
                    });
                }}
              >
                Corregir
              </Btn>
              <Btn
                disabled={readOnly}
                onClick={async () => {
                  if (
                    (d.cells?.[selected] !== undefined ||
                      d.checked?.includes(selected)) &&
                    !(await askText(
                      "¿Sustituir el resultado y retirar la verificación de esta celda?",
                      "Se conservará tu comentario.",
                      true,
                    ))
                  )
                    return;
                  if (!isCurrent(d))
                    return toast(
                      "La revisión cambió. Vuelve a abrir la celda.",
                    );
                  update(d.id, {
                    checked: d.checked?.filter((k) => k !== selected),
                    cells: {
                      ...d.cells,
                      [selected]: formatResult(
                        extract(active.text || "", columns[idx]),
                        columns[idx],
                      ),
                    },
                  });
                }}
              >
                Reprocesar
              </Btn>
              <label>
                Comentario
                <input
                  key={selected}
                  readOnly={readOnly}
                  name="comment"
                  defaultValue={d.cells?.[selected + "-note"]}
                  onBlur={(e) => {
                    if (
                      e.target.value !== (d.cells?.[selected + "-note"] || "")
                    )
                      update(d.id, {
                        cells: {
                          ...d.cells,
                          [selected + "-note"]: e.target.value,
                        },
                      });
                  }}
                />
              </label>
              <Btn
                disabled={readOnly}
                className="primary"
                onClick={(e) =>
                  update(
                    d.id,
                    {
                      checked: d.checked?.includes(selected)
                        ? d.checked.filter((k) => k !== selected)
                        : Array.from(new Set([...(d.checked || []), selected])),
                      cells: {
                        ...d.cells,
                        [selected + "-note"]:
                          e.currentTarget.parentElement!.querySelector("input")!
                            .value,
                      },
                    },
                    d.checked?.includes(selected)
                      ? "Celda pendiente"
                      : "Celda verificada",
                  )
                }
              >
                {d.checked?.includes(selected)
                  ? "Retirar verificación"
                  : "Marcar verificada"}
              </Btn>
              {visible.some((doc) =>
                columns.some(
                  (_, i) =>
                    key(doc, i) !== selected &&
                    !d.checked?.includes(key(doc, i)),
                ),
              ) && (
                <Btn
                  onClick={() => {
                    const keys = visible.flatMap((doc) =>
                      columns.map((_, i) => key(doc, i)),
                    );
                    const at = keys.indexOf(selected);
                    pick(
                      [...keys.slice(at + 1), ...keys.slice(0, at)].find(
                        (k) => !d.checked?.includes(k),
                      ) || "",
                    );
                  }}
                >
                  Siguiente pendiente
                </Btn>
              )}
              <A to={"/studio/" + active.id}>Proponer cambio en estudio</A>
            </article>
          )
        )}
      </div>
    </section>
  );
}

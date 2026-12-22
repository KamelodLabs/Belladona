import { templatePaper } from "./paper";
import { DocumentReader } from "./reader";
import { DeliveryMenu } from "./delivery";
import { useView } from "./view";
import { useState } from "react";
import { Plus } from "lucide-react";
import { FieldValue } from "./field-picker";
import { plain } from "./files";
import {
  fieldsOf,
  templateSource,
  replaceFields,
  formatField,
  prefill,
  documentText,
} from "./legal-fields";
import {
  open,
  useApp,
  visit,
  save,
  go,
  download,
  update,
  toast,
} from "./store";
import { lines, row, fold, type Kind, type Item } from "./model";
import { Header, A, Btn, Edit, Empty, Rows, Find, Picker, Tabs } from "./ui";
import { FirstRun } from "./review-empty";
import { GuidePositions } from "./guide-positions";
const kinds: Record<string, [Kind, string]> = {
  tools: ["tool", "Herramientas"],
  forms: ["form", "Cuestionarios"],
  guides: ["guide", "Guías de revisión"],
  templates: ["template", "Plantillas"],
  flows: ["flow", "Flujos de trabajo"],
};
export function Tools() {
  const { list, page, current } = useApp();
  const [kind, title] = kinds[page];
  const [q, set] = useView<string>("q", ""),
    [type, filter] = useView<string>("type", "");
  const first = kind === "guide" && !list(kind).length;
  const shown = list(kind).filter(
    (t) =>
      (!type || t.tag === type) &&
      fold([t.name, t.text, t.tag, t.place, t.owner].join(" ")).includes(
        fold(q.trim()),
      ),
  );
  return (
    <>
      <Header
        title={current?.name || title}
        back={current ? ["/" + page, title] : undefined}
      >
        {current ? (
          <>
            {!(current.kind === "template" && current.json) && (
              <Edit d={current} />
            )}
            {current.kind === "template" && current.json ? (
              <DeliveryMenu d={current} />
            ) : (
              <Btn
                onClick={() =>
                  download(current.name + ".md", current.text || "")
                }
              >
                Exportar
              </Btn>
            )}
          </>
        ) : (
          !first && (
            <Btn className="primary" onClick={() => open("edit", { kind })}>
              <Plus />
              Crear
            </Btn>
          )
        )}
      </Header>
      <section className="stack">
        {current ? (
          <Tool d={current} />
        ) : (
          <>
            <Tabs>
              {Object.entries(kinds).map(([key, [, label]]) => (
                <A
                  key={key}
                  className={page === key ? "active" : ""}
                  to={"/" + key}
                >
                  {label}
                </A>
              ))}
            </Tabs>
            {first ? (
              <FirstRun
                title="Crea tu primera guía"
                action={
                  <Btn
                    className="primary"
                    onClick={() => open("edit", { kind })}
                  >
                    Crear guía
                  </Btn>
                }
              >
                Define las posiciones del despacho y compáralas con cada
                contrato.
              </FirstRun>
            ) : (
              <>
                <div className="flex">
                  <Find value={q} set={set} />
                  {kind === "tool" && (
                    <select
                      value={type}
                      onChange={(e) => filter(e.target.value)}
                      aria-label="Tipo"
                    >
                      <option value="">Todas</option>
                      <option>Asistente</option>
                      <option>Redacción</option>
                      <option>Tabular</option>
                    </select>
                  )}
                </div>
                <div className="cards">
                  {!shown.length && (
                    <Empty
                      filtered={!!(q || type)}
                      title={
                        q || type
                          ? undefined
                          : "Aún no hay " + title.toLowerCase()
                      }
                      hint={
                        q || type
                          ? undefined
                          : "Crea la primera para reutilizarla en tus expedientes."
                      }
                      action={
                        q || type ? (
                          <Btn
                            className="outline"
                            onClick={() => {
                              set("");
                              filter("");
                            }}
                          >
                            Limpiar filtros
                          </Btn>
                        ) : undefined
                      }
                    />
                  )}
                  {shown.map((t) => (
                    <article className="stack directCard" key={t.id}>
                      <div className="between">
                        <small>
                          {t.tag || title} · {t.place || "Despacho"}
                        </small>
                      </div>
                      <h2>
                        <A to={"/" + page + "/" + t.id}>{t.name}</A>
                      </h2>
                      <p className="cut">{t.text}</p>
                    </article>
                  ))}
                </div>
              </>
            )}
            {kind === "template" && (
              <>
                <h2>Modelos jurídicos</h2>
                {[
                  "Convenio de confidencialidad",
                  "Contrato de arrendamiento",
                  "Carta poder",
                ]
                  .filter((n) => fold(n).includes(fold(q.trim())))
                  .map((n) => (
                    <Btn
                      className="start line"
                      key={n}
                      onClick={() =>
                        open("edit", {
                          kind,
                          text:
                            n +
                            "\n{{lugar}}, {{fecha}}\nComparece {{cliente}} para declarar\n{{declaraciones}}\nCláusulas\n{{cláusulas}}\nFirma · {{cliente}}",
                        })
                      }
                    >
                      + {n}
                    </Btn>
                  ))}
              </>
            )}
          </>
        )}
      </section>
    </>
  );
}
function Tool({ d }: { d: Item }) {
  const { list, get, p } = useApp();
  const [matter, set] = useState(d.matter || ""),
    [step, next] = useState(Number(d.status) || 0);
  const [drafts, remember] = useState<Record<string, Record<string, string>>>(
    {},
  );
  const source =
    d.kind === "template"
      ? templateSource(d.json || plain(d.text || ""))
      : undefined;
  const m = get(matter),
    text = d.text || "",
    fields = source
      ? fieldsOf(source).map((f) => ({
          ...f,
          value:
            drafts[matter]?.["field:" + f.name] ??
            prefill(f.name, m, get(m?.client), p.firm),
        }))
      : [];
  const filled = source && replaceFields(source, fields);
  const type = d.kind;
  const entries = lines(text);
  const tool = list("tool").find((t) => t.name === entries[step]);
  function use(t: Item) {
    if (t.tag === "Tabular" || type === "guide") {
      go("/reviews/new/" + t.id);
      return;
    }
    const chat = row("chat", t.name, {
      matter,
      ids: (t.ids || []).filter((i) => !matter || get(i)?.matter === matter),
    });
    save(chat);
    go("/assistant/" + chat.id + "/" + t.id);
  }
  return (
    <div className="columns" data-assembly={!!filled}>
      <div className="stack">
        <div className="between">
          <small>
            {d.tag} {d.format} {d.place} {d.owner}
          </small>
          <Picker
            kind="case"
            value={matter}
            onChange={(id) => {
              if (source && !matter && id && drafts[""] && !drafts[id]) {
                const { "": unassigned, ...others } = drafts;
                remember({ ...others, [id]: unassigned });
              }
              set(id);
            }}
            empty="Seleccionar expediente"
          />
        </div>
        {type === "guide" ? (
          <GuidePositions rules={entries} />
        ) : filled ? (
          <div
            className="assemblyPaper"
            onClick={(e) => {
              const target = (e.target as HTMLElement).closest<HTMLElement>(
                "[data-reader-field]",
              );
              if (target) {
                const i = fields.findIndex(
                  (f) => f.name === target.dataset.readerField,
                );
                e.currentTarget
                  .closest(".columns")
                  ?.querySelectorAll<HTMLElement>(
                    "[data-assembly-field] input,[data-assembly-field] select",
                  )
                  [i]?.focus();
              }
            }}
          >
            <DocumentReader
              doc={{ name: d.name, json: filled }}
              caption="Vista del borrador"
              expand
            />
          </div>
        ) : type === "flow" ? (
          <ol className="flowPath">
            {entries.map((entry, i) => (
              <li key={i} aria-current={i === step ? "step" : undefined}>
                <small>
                  {i < step
                    ? "Completado"
                    : i === step
                      ? "En curso"
                      : "Siguiente"}
                </small>
                {entry}
              </li>
            ))}
          </ol>
        ) : type === "form" ? (
          <div className="formProof stack">
            <small>Vista del borrador · {m?.name || "Sin expediente"}</small>
            {entries.map((question, i) => (
              <div key={i}>
                <b>{question}</b>
                <p className="pre">
                  {drafts[matter]?.["answer:" + i] || "Sin respuesta"}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <article className="pre">{text}</article>
        )}
        {type === "flow" ? (
          <div className="stack">
            <progress
              aria-label="Progreso del flujo"
              value={step}
              max={Math.max(1, entries.length)}
            />
            {step > 0 && (
              <Btn
                disabled={p.role === "Lector"}
                onClick={() => {
                  next(step - 1);
                  update(
                    d.id,
                    { status: String(step - 1), matter },
                    "Paso reabierto",
                  );
                }}
              >
                Reabrir paso anterior
              </Btn>
            )}
            <b>{entries[step] || "Flujo completado"}</b>
            {tool && (
              <Btn
                className="outline"
                onClick={() => {
                  update(d.id, { status: String(step), matter });
                  use(tool);
                }}
              >
                Abrir herramienta
              </Btn>
            )}
            <Btn
              disabled={p.role === "Lector" || !entries.length}
              onClick={() => {
                const i = step === entries.length ? 0 : step + 1;
                next(i);
                update(
                  d.id,
                  { status: String(i), matter },
                  "Progreso guardado",
                );
              }}
            >
              {step === entries.length ? "Reiniciar" : "Completar paso"}
            </Btn>
          </div>
        ) : type === "form" || type === "template" ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (filled && fields.some((field) => !formatField(field)))
                return toast(
                  "Revisa los campos pendientes antes de preparar el borrador",
                );
              const value = filled
                ? documentText(filled)
                : entries.map((q, i) => q + "\n" + f.get("x" + i)).join("\n\n");
              const doc = row("doc", d.name + " · Borrador", {
                text: value,
                json: filled,
                paper: templatePaper(d.paper),
                matter,
              });
              save(doc, "Documento preparado");
              visit(doc);
            }}
          >
            {filled && (
              <div className="assemblyProgress">
                <b>Datos del borrador</b>
                <small>
                  {fields.filter((f) => formatField(f)).length} de{" "}
                  {fields.length} completos
                </small>
                {fields.length > 0 && (
                  <progress
                    value={fields.filter((f) => formatField(f)).length}
                    max={fields.length}
                  />
                )}
              </div>
            )}
            {filled && fields.some((x) => !formatField(x)) && (
              <Btn
                className="outline"
                onClick={(e) => {
                  const index = fields.findIndex((x) => !formatField(x));
                  e.currentTarget.form
                    ?.querySelectorAll<HTMLElement>("[data-assembly-field]")
                    [index]?.querySelector<HTMLElement>("input,select,textarea")
                    ?.focus();
                }}
              >
                Ir al primer dato pendiente
              </Btn>
            )}
            {filled
              ? fields.map((field) => (
                  <div
                    key={field.name}
                    data-assembly-field={field.name}
                    onFocus={(e) => {
                      const paper = e.currentTarget
                        .closest(".columns")
                        ?.querySelector(".assemblyPaper");
                      const matches = Array.from(
                        paper?.querySelectorAll<HTMLElement>(
                          "[data-reader-field]",
                        ) ?? [],
                      );
                      matches.forEach((node) =>
                        node.toggleAttribute(
                          "data-selected",
                          node.dataset.readerField === field.name,
                        ),
                      );
                      const hit = matches.find(
                        (node) => node.dataset.readerField === field.name,
                      );
                      const area = paper?.querySelector(".readerPaper");
                      if (hit && area)
                        area.scrollTop +=
                          hit.getBoundingClientRect().top -
                          area.getBoundingClientRect().top -
                          area.clientHeight / 3;
                    }}
                  >
                    <FieldValue
                      title={field.name}
                      field={field}
                      change={(value) =>
                        remember({
                          ...drafts,
                          [matter]: {
                            ...drafts[matter],
                            ["field:" + field.name]: value,
                          },
                        })
                      }
                    />
                    {field.value && !formatField(field) && (
                      <small role="alert">Valor no válido.</small>
                    )}
                  </div>
                ))
              : entries.map((key, i) => (
                  <label key={i}>
                    {key}
                    <textarea
                      required
                      rows={4}
                      name={"x" + i}
                      value={drafts[matter]?.["answer:" + i] ?? ""}
                      onChange={(e) =>
                        remember({
                          ...drafts,
                          [matter]: {
                            ...drafts[matter],
                            ["answer:" + i]: e.target.value,
                          },
                        })
                      }
                    />
                  </label>
                ))}
            <button className="primary" disabled={p.role === "Lector"}>
              Preparar borrador
            </button>
            {type === "form" && (
              <Btn
                onClick={() =>
                  matter
                    ? open("share", { matter, id: undefined, text: d.id })
                    : toast("Selecciona un expediente")
                }
              >
                Compartir con cliente
              </Btn>
            )}
          </form>
        ) : (
          <Btn className="primary" onClick={() => use(d)}>
            Ejecutar
          </Btn>
        )}
      </div>
      <div className="stack">
        <article>
          <h3>Referencias</h3>
          <Rows items={list("doc").filter((x) => d.ids?.includes(x.id))} />
        </article>
        {type === "guide" && (
          <>
            <h3>Ejecuciones</h3>
            <Rows items={list("review").filter((x) => x.parent === d.id)} />
          </>
        )}
        <Btn
          className="outline"
          onClick={() => {
            const copy = {
              ...d,
              id: crypto.randomUUID(),
              name: d.name + " · copia",
            };
            save(copy);
            visit(copy);
          }}
        >
          Duplicar
        </Btn>
      </div>
    </div>
  );
}

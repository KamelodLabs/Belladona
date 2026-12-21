import { useState } from "react";
import { Plus, ArrowRight } from "lucide-react";
import { useView } from "./view";
import { useApp, visit, save, toast } from "./store";
import { fold, lines, row } from "./model";
import { A, Header, Picker, Rows, Field, Multi, Find } from "./ui";
import { Matrix } from "./review-grid";
import { FirstRun } from "./review-empty";
export { Compare } from "./compare";
export function Reviews() {
  const { list, id, current, tab, get } = useApp();
  const [q, set] = useView<string>("list", "");
  const reviews = list("review");
  const first = !id && !reviews.length;
  return (
    <>
      <Header
        title={current?.name || "Revisión en tabla"}
        back={id ? ["/reviews", "Revisiones"] : undefined}
      >
        {!id && !first && (
          <A className="primary" to="/reviews/new">
            <Plus />
            Nueva revisión
          </A>
        )}
      </Header>
      {current?.kind === "review" ? (
        <Matrix d={current} />
      ) : id === "new" ? (
        <section className="stack">
          <NewReview initial={tab} />
        </section>
      ) : first ? (
        <FirstRun
          title="Crea tu primera revisión"
          action={
            <A className="primary" to="/reviews/new">
              Nueva revisión
            </A>
          }
        >
          Compara cláusulas de varios contratos en una tabla y corrige cada
          respuesta con su fuente.
        </FirstRun>
      ) : (
        <section className="stack">
          <h2>Revisiones guardadas</h2>
          <Find hint="Buscar revisión o expediente" value={q} set={set} />
          <Rows
            filtered={!!q.trim()}
            items={reviews.filter((d) =>
              fold(
                [d.name, get(d.matter)?.name, d.columns?.join(" ")].join(" "),
              ).includes(fold(q.trim())),
            )}
          />
          <A to="/guides">
            Abrir guías de revisión <ArrowRight />
          </A>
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
      <Field title="Acceso" name="access" options={["Privado", "Despacho"]} />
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

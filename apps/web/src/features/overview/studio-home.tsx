import { useState } from "react";
import {
  FileText,
  FilePlus2,
  FolderOpen,
  ArrowUpRight,
  Layers,
  MessageCircle,
  Paperclip,
} from "lucide-react";
import { type Item, fold } from "./model";
import { useApp, visit, open, inspect } from "./store";
import { pendingFields } from "./legal-fields";
import { importFiles } from "./files";
import { Btn, Find, A, Header } from "./ui";
import { useView } from "./view";
const count = (d: Item) => d.notes?.filter((n) => !n.done).length ?? 0;
export function StudioHome({ matter }: { matter?: Item }) {
  const { list, get, p } = useApp();
  const [q, set] = useView<string>("search", "");
  const [filter, choose] = useView<string>("studioFilter", "Todos");
  const [selected, pick] = useState("");
  const docs = list("doc")
    .filter((d) => !matter || d.matter === matter.id)
    .sort((a, b) => b.at - a.at);
  const search = fold(q.trim());
  const files = docs.filter((d) =>
    fold(
      [d.name, d.text, get(d.matter)?.name, get(d.matter)?.folio].join(" "),
    ).includes(search),
  );
  const groups = [
    { name: "Todos", items: files },
    {
      name: "Por revisar",
      items: files.filter(
        (d) => count(d) || pendingFields(d) || d.tag === "Seguimiento",
      ),
    },
    { name: "Con versiones", items: files.filter((d) => d.versions?.length) },
  ];
  const shown = groups.find((g) => g.name === filter)?.items ?? files;
  const current = shown.find((d) => d.id === selected) ?? shown[0];
  const templates = list("template").filter((t) =>
    fold(t.name).includes(search),
  );
  return (
    <>
      <Header
        title={matter?.name ?? "Estudio"}
        back={matter ? ["/cases/" + matter.id, "Expediente"] : undefined}
      >
        <A to="/templates">Usar plantilla</A>
      </Header>
      <section className="studioHome">
        <div className="studioShelf">
          <div>
            <small>ESPACIO DE REDACCIÓN</small>
            <h2>{matter?.folio || "Escritorio documental"}</h2>
          </div>
          {p.role !== "Lector" && (
            <div className="shelfActions">
              <Btn
                className="primary"
                onClick={() =>
                  open("edit", { kind: "doc", matter: matter?.id })
                }
              >
                <FilePlus2 />
                Nuevo documento
              </Btn>
              <label className="outline upload">
                <Paperclip />
                Subir documentos
                <input
                  type="file"
                  multiple
                  accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg"
                  onChange={(e) => {
                    void importFiles(
                      Array.from(e.target.files || []),
                      matter?.id,
                    );
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          )}
        </div>
        <div className="studioWorkspace">
          <div>
            <Find hint="Buscar en Estudio" value={q} set={set} />
            <div className="fileFilters">
              {groups.map((g) => (
                <Btn
                  key={g.name}
                  aria-pressed={filter === g.name}
                  onClick={() => choose(g.name)}
                >
                  {g.name} <small>{g.items.length}</small>
                </Btn>
              ))}
            </div>
            {!shown.length && <p>No hay documentos en esta vista.</p>}
            {shown.map((d) => (
              <div
                key={d.id}
                className="studioFile"
                data-current={d === current}
              >
                <Btn onClick={() => visit(d)}>
                  <FileText />
                  <span>
                    <b>{d.name}</b>
                    <small>
                      {get(d.matter)?.folio || "Sin expediente"} ·{" "}
                      {get(d.matter)?.name || "Biblioteca"}
                    </small>
                  </span>
                </Btn>
                <Btn
                  label={
                    "Vista previa de " +
                    d.name +
                    (pendingFields(d)
                      ? " · Faltan datos"
                      : count(d)
                        ? " · " + count(d) + " por revisar"
                        : d.tag === "Seguimiento"
                          ? " · Seguimiento"
                          : "")
                  }
                  aria-pressed={d === current}
                  onClick={() => {
                    pick(d.id);
                    if (matchMedia("(max-width: 850px)").matches)
                      requestAnimationFrame(() =>
                        document
                          .querySelector(".studioPreview")
                          ?.scrollIntoView({ block: "start" }),
                      );
                  }}
                >
                  {pendingFields(d) ? (
                    "Faltan datos"
                  ) : count(d) ? (
                    <>
                      <MessageCircle />
                      {count(d)}
                    </>
                  ) : d.tag === "Seguimiento" ? (
                    "Seguimiento"
                  ) : (
                    "Vista previa"
                  )}
                  <ArrowUpRight />
                </Btn>
              </div>
            ))}
          </div>
          <div className="studioContext">
            {current && (
              <div className="studioPreview">
                <small>
                  VISTA PREVIA ·{" "}
                  {new Date(current.at).toLocaleDateString("es-MX")}
                </small>
                <h3>{current.name}</h3>
                <div className="samplePage">
                  {current.text?.slice(0, 1250) ||
                    "Abre el archivo para consultar su contenido."}
                </div>
                <p>
                  {current.versions?.length === 1
                    ? "1 versión guardada"
                    : (current.versions?.length || 0) +
                      " versiones guardadas"}{" "}
                  ·{" "}
                  {count(current) === 1
                    ? "1 pendiente"
                    : count(current) + " pendientes"}
                </p>
                <Btn className="primary" onClick={() => visit(current)}>
                  Abrir documento <ArrowUpRight />
                </Btn>
              </div>
            )}
            {templates.length > 0 && (
              <div>
                <h3>Plantillas</h3>
                {templates.slice(0, 4).map((t) => (
                  <A key={t.id} to={"/templates/" + t.id}>
                    <Layers />
                    {t.name}
                  </A>
                ))}
                <A to="/templates">Todas las plantillas</A>
              </div>
            )}
          </div>
        </div>
        {matter ? (
          <Btn onClick={() => inspect("ask", matter.id)}>
            Consultar al asistente
          </Btn>
        ) : (
          <>
            <h3>Abrir expediente</h3>
            <div className="caseShelf">
              {list("case")
                .filter((d) =>
                  fold([d.name, d.folio].join(" ")).includes(search),
                )
                .map((d) => (
                  <A key={d.id} to={"/studio/" + d.id}>
                    <FolderOpen />
                    <span>
                      {d.name}
                      <small>{d.folio}</small>
                    </span>
                  </A>
                ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}

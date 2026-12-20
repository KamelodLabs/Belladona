import { useState } from "react";
import { row, day, type Kind } from "./model";
import { open, useApp, save, close, visit, reset, toast } from "./store";
import {
  Btn,
  Modal,
  Field,
  DialogActions,
  opts,
  names,
  Results,
  Multi,
} from "./ui";
import { importFiles } from "./files";
import { ShareForm } from "./sharing";
export function Dialog() {
  const { modal } = useApp();
  if (!modal) return null;
  if (modal.action === "create")
    return (
      <Modal title="Crear">
        <div className="stack">
          {(["task", "doc", "case", "client"] as const).map((kind) => (
            <Btn
              key={kind}
              className="outline"
              onClick={() =>
                open("edit", {
                  kind,
                  matter: ["doc", "task"].includes(kind)
                    ? modal.matter
                    : undefined,
                  parent: kind === "case" ? modal.parent : undefined,
                })
              }
            >
              {names[kind]}
            </Btn>
          ))}
        </div>
      </Modal>
    );
  if (modal.action === "search")
    return (
      <Modal title="Buscar en el despacho">
        <Results mode="all" />
      </Modal>
    );
  if (modal.action === "share") return <ShareForm />;
  if (modal.action === "reset")
    return (
      <Modal title="Restablecer demostración">
        <p>
          Se borrarán los cambios y enlaces locales. Esta acción no se puede
          deshacer.
        </p>
        <Btn
          className="primary"
          onClick={() => {
            indexedDB.deleteDatabase("galeeuz-originals");
            reset();
          }}
        >
          Restablecer datos
        </Btn>
      </Modal>
    );
  return <RecordForm />;
}
function RecordForm() {
  const { modal, get, list, p } = useApp();
  const m = modal!,
    d = get(m.id),
    kind: Kind = d?.kind || m.kind || "doc";
  const matter = d?.matter || m.matter;
  const [step, next] = useState(1),
    [busy, setBusy] = useState(false);
  const [ids, select] = useState(d?.ids || []);
  const wizard = !d && kind === "case";
  const members = list("member").map((x) => x.name);
  const clients = opts(list("client"));
  const titles = ["Información básica", "Documentación", "Equipo y permisos"];
  const rich = ["guide", "tool", "flow", "form", "template"].includes(kind);
  return (
    <Modal title={(d ? "Editar " : "Crear ") + names[kind].toLowerCase()}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (wizard && step < 3) {
            next(step + 1);
            return;
          }
          if (busy) return;
          const fd = new FormData(e.currentTarget);
          const values = Object.fromEntries(
            Array.from(fd.entries()).filter(
              (pair): pair is [string, string] => typeof pair[1] === "string",
            ),
          );
          if (!values.name.trim()) return toast("Escribe un nombre");
          if (values.newClient?.trim()) {
            const client = row("client", values.newClient.trim(), {
              email: values.newEmail,
            });
            save(client, "Cliente creado", true);
            values.client = client.id;
          }
          delete values.newClient;
          delete values.newEmail;
          const result = {
            ...(d || row(kind, values.name, { matter, parent: m.parent })),
            ...values,
            ids,
          };
          if (kind === "case" || kind === "tool")
            result.memory = fd.has("memory");
          if (kind === "task" && !result.status) result.status = "Pendiente";
          if (kind === "case" && !result.folio)
            result.folio =
              "EXP-" +
              new Date().getFullYear() +
              "/" +
              String(list("case").length + 1).padStart(4, "0");
          setBusy(true);
          save(
            result,
            d
              ? "Cambios guardados"
              : names[kind] +
                  (["task", "folder", "guide", "tool", "template"].includes(
                    kind,
                  )
                    ? " creada"
                    : " creado"),
          );
          if (wizard) {
            for (const id of ids) {
              const file = get(id);
              if (file)
                save({
                  ...file,
                  id: crypto.randomUUID(),
                  matter: result.id,
                  parent: undefined,
                });
            }
            await importFiles(
              fd
                .getAll("files")
                .filter((f): f is File => f instanceof File && !!f.size),
              result.id,
            );
          }
          close();
          if (!d && kind !== "member" && kind !== "folder" && kind !== "task")
            visit(result);
        }}
      >
        {wizard && (
          <div className="between">
            <b>
              {step} de 3 · {titles[step - 1]}
            </b>
            <progress value={step} max="3" />
          </div>
        )}
        <div className="stack" hidden={step !== 1}>
          <Field
            title={kind === "case" ? "Asunto" : "Nombre"}
            name="name"
            value={d?.name}
            required
          />
          {kind === "case" && (
            <>
              <Field
                name="client"
                title="Cliente"
                options={clients}
                value={d?.client || m.parent}
              />
              <details>
                <summary>O registrar un nuevo cliente</summary>
                <Field name="newClient" title="Nombre del cliente" />
                <Field name="newEmail" title="Correo" type="email" />
              </details>
              <div className="pair">
                <Field
                  name="folio"
                  title="Folio"
                  value={d?.folio}
                  hint="Automático"
                />
                <Field
                  name="tag"
                  title="Materia"
                  value={d?.tag}
                  options={[
                    "Mercantil",
                    "Civil",
                    "Penal",
                    "Familiar",
                    "Laboral",
                    "Administrativo",
                    "Constitucional",
                    "Otra",
                  ]}
                />
              </div>
              <div className="pair">
                <Field name="place" title="Jurisdicción" value={d?.place} />
                <Field
                  name="status"
                  title="Etapa"
                  value={d?.status}
                  options={[
                    "En revisión",
                    "Negociación",
                    "Pruebas",
                    "Audiencia",
                    "Sentencia",
                    "Cerrado",
                  ]}
                />
              </div>
              <Field name="text" title="Resumen" area value={d?.text} />
            </>
          )}
          {kind === "client" && (
            <>
              <Field
                name="tag"
                title="Tipo"
                options={["Persona física", "Persona moral"]}
                value={d?.tag}
              />
              <Field name="folio" title="RFC" value={d?.folio} />
              <Field
                name="phone"
                title="Teléfono"
                type="tel"
                value={d?.phone}
              />
              <Field
                name="text"
                title="Dirección y notas"
                area
                value={d?.text}
              />
            </>
          )}
          {["client", "member"].includes(kind) && (
            <Field
              name="email"
              type="email"
              title="Correo"
              required={kind === "member"}
              value={d?.email}
            />
          )}
          {kind === "member" && (
            <Field
              name="tag"
              title="Rol simulado"
              options={["Editor", "Lector", "Propietario"]}
              value={d?.tag}
            />
          )}
          {["doc", "task", "folder"].includes(kind) && (
            <Field
              name="matter"
              title="Expediente"
              options={opts(list("case"))}
              value={matter}
            />
          )}
          {kind === "doc" && (
            <Field
              name="parent"
              title="Carpeta"
              value={d?.parent || m.parent}
              options={opts(list("folder"))}
            />
          )}
          {kind === "task" && (
            <>
              <Field
                name="date"
                title="Fecha y hora local"
                type="datetime-local"
                value={d?.date || m.text || day() + "T12:00"}
                required
              />
              <div className="pair">
                <Field
                  name="tag"
                  title="Tipo"
                  options={["Tarea", "Término", "Audiencia"]}
                  value={d?.tag}
                />
                <Field
                  name="owner"
                  title="Responsable"
                  options={members}
                  value={d?.owner}
                />
              </div>
              <Field
                name="text"
                title="Notas y recordatorio"
                area
                value={d?.text}
              />
              <Multi items={list("doc")} selected={ids} set={select} />
            </>
          )}
          {rich && (
            <>
              {kind === "tool" && (
                <>
                  <div className="pair">
                    <Field
                      name="tag"
                      title="Salida"
                      options={["Asistente", "Tabular", "Redacción"]}
                      value={d?.tag}
                    />
                    <Field
                      name="format"
                      title="Idioma"
                      value={d?.format || "Español"}
                    />
                  </div>
                  <Field name="type" title="Área de práctica" value={d?.type} />
                  <label>
                    <input
                      type="checkbox"
                      name="memory"
                      defaultChecked={d?.memory}
                    />{" "}
                    Mostrar en acciones rápidas
                  </label>
                </>
              )}
              {["guide", "tool"].includes(kind) && (
                <Field
                  name="place"
                  title="Jurisdicción"
                  value={d?.place || "México"}
                />
              )}
              {kind === "guide" && (
                <>
                  <Field
                    name="owner"
                    title="Parte representada"
                    value={d?.owner}
                  />
                  <Field name="tag" title="Materia" value={d?.tag} />
                </>
              )}
              {kind === "flow" && (
                <small>
                  Herramientas disponibles ·{" "}
                  {list("tool")
                    .map((d) => d.name)
                    .join(", ")}
                </small>
              )}
              <Field
                area
                required
                name="text"
                title={
                  (
                    {
                      guide:
                        "Una regla por línea · concepto | preferida | alternativa | límite o escalamiento",
                      tool: "Instrucciones o una columna por línea",
                      template:
                        "Texto y campos entre dobles llaves {{cliente}}",
                      flow: "Nombres de herramientas en orden, uno por línea",
                      form: "Una pregunta por línea",
                    } as Record<string, string>
                  )[kind]
                }
                value={d?.text || m.text}
              />
              <label>
                Importar texto o Markdown
                <input
                  type="file"
                  accept=".md,.txt"
                  onChange={async (e) => {
                    const input = e.currentTarget,
                      file = input.files?.[0];
                    if (file && input.form)
                      (
                        input.form.elements.namedItem(
                          "text",
                        ) as HTMLTextAreaElement
                      ).value = await file.text();
                  }}
                />
              </label>
              <small>Documentos de referencia</small>
              <Multi items={list("doc")} selected={ids} set={select} />
            </>
          )}
        </div>
        {wizard && (
          <div className="stack" hidden={step !== 2}>
            <label>
              Incorporar archivos
              <input
                type="file"
                multiple
                name="files"
                accept=".docx,.pdf,.txt,.md,.jpg,.png"
              />
            </label>
            <small>Crear copias desde la biblioteca</small>
            <Multi items={list("doc")} selected={ids} set={select} />
          </div>
        )}
        {kind === "case" && (
          <div className="stack" hidden={wizard && step !== 3}>
            <Field
              name="owner"
              title="Responsable"
              options={members}
              value={d?.owner || p.name}
            />
            <Field
              name="access"
              title="Acceso interno"
              options={["Despacho", "Privado", "Equipo de revisión"]}
              value={d?.access}
            />
            <label>
              <input
                type="checkbox"
                name="memory"
                defaultChecked={d?.memory ?? p.memory === "Sí"}
              />{" "}
              Memoria del expediente
            </label>
          </div>
        )}
        <div className="end">
          {step > 1 && <Btn onClick={() => next(step - 1)}>Atrás</Btn>}
          <DialogActions
            label={
              busy
                ? "Guardando…"
                : wizard && step < 3
                  ? "Continuar"
                  : d
                    ? "Guardar"
                    : "Crear"
            }
          />
        </div>
      </form>
    </Modal>
  );
}

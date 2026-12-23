import { schedule, localZone } from "./schedule";
import { useRef, useState } from "react";
import { caseCopy, row, day, stages, type Item, type Kind } from "./model";
import {
  open,
  useApp,
  saveTogether,
  close,
  visit,
  reset,
  toast,
} from "./store";
import { Btn, Modal, Field, DialogActions, opts, names, Multi } from "./ui";
import { importFiles } from "./files";
import { ShareForm } from "./sharing";
import { NewMatter } from "./matter-new";
export function Dialog() {
  const { modal, p } = useApp();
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
  if (modal.action === "share") return <ShareForm />;
  if (modal.action === "edit" && !modal.id && modal.kind === "case")
    return <NewMatter client={modal.parent} close={close} />;
  if (modal.action === "reset")
    return (
      <Modal title="Restablecer demostración">
        <p>
          Se borrarán los cambios y enlaces locales. Esta acción no se puede
          deshacer.
        </p>
        <Btn
          className="primary"
          disabled={p.role === "Lector"}
          onClick={() => void reset()}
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
  const [busy, setBusy] = useState(false);
  const [ids, select] = useState(d?.ids || []);
  const creatingCase = !d && kind === "case";
  const members = Array.from(
    new Set(
      [p.name, ...list("member").map((x) => x.name), d?.owner || ""].filter(
        Boolean,
      ),
    ),
  );
  const [repeat, setRepeat] = useState("");
  const [warning, warn] = useState("");
  const submitting = useRef(false);
  const clients = list("client");
  const [clientId, setClientId] = useState(d?.client || m.parent || "");
  const newClient = clientId === "new";
  const unavailable =
    !!clientId &&
    !newClient &&
    !clients.some((client) => client.id === clientId);
  const rich = ["guide", "tool", "flow", "form", "template"].includes(kind);
  return (
    <Modal title={(d ? "Editar " : "Crear ") + names[kind].toLowerCase()}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (submitting.current) return;
          if (p.role === "Lector") return toast("Tu perfil es de solo lectura");
          const fd = new FormData(e.currentTarget);
          const values = Object.fromEntries(
            Array.from(fd.entries()).filter(
              (pair): pair is [string, string] => typeof pair[1] === "string",
            ),
          );
          if (!values.name.trim()) return toast("Escribe un nombre");
          if (kind === "case" && unavailable)
            return toast("Selecciona un cliente disponible");
          if (kind === "case" && newClient && !values.newClient?.trim())
            return toast("Escribe el nombre del cliente");
          if (kind === "doc" || kind === "folder") {
            const parent =
              kind === "doc" ? values.parent : d?.parent || m.parent;
            const folder = get(parent);
            if (
              parent &&
              (folder?.kind !== "folder" ||
                folder.trash ||
                (folder.matter && folder.matter !== values.matter))
            )
              return toast("Elige una carpeta del mismo expediente");
          }
          const options = {
            repeat,
            count: Number(fd.get("count")),
            scope: values.scope,
            fold: values.fold,
            allow: fd.has("allow"),
          };
          for (const k of ["count", "fold", "allow", "scope"]) delete values[k];
          const changes = [];
          if (kind === "case" && newClient) {
            const client = row("client", values.newClient.trim(), {
              email: values.newEmail,
              phone: values.newPhone,
            });
            changes.push({ item: client, event: "Cliente creado" });
            values.client = client.id;
          }
          delete values.newClient;
          delete values.newEmail;
          delete values.newPhone;
          // Form field names are the contract field names of the edited kind.
          const result = {
            ...(d || row(kind, values.name, { matter, parent: m.parent })),
            ...values,
            ids,
          } as Item;
          if (result.kind === "case") delete result.parent;
          if (result.kind === "case" || result.kind === "tool")
            result.memory = fd.has("memory");
          if (result.kind === "task" && !result.status)
            result.status = "Pendiente";
          if (result.kind === "case" && !result.folio)
            result.folio =
              "EXP-" +
              new Date().getFullYear() +
              "/" +
              String(list("case").length + 1).padStart(4, "0");
          if (result.kind === "task") {
            try {
              const occurrences = schedule(
                result,
                d?.kind === "task" ? d : undefined,
                list("task"),
                options,
              );
              saveTogether(
                occurrences.map((item) => ({
                  item,
                  event: d ? "Tarea actualizada" : "Tarea creada",
                })),
              );
              submitting.current = true;
              close();
              return;
            } catch (error) {
              warn(error instanceof Error ? error.message : "Revisa la fecha");
              return;
            }
          }
          submitting.current = true;
          setBusy(true);
          changes.push({
            item: result,
            event: d
              ? "Cambios guardados"
              : names[kind] +
                (["task", "folder", "guide", "tool", "template"].includes(kind)
                  ? " creada"
                  : " creado"),
          });
          if (result.kind === "case" && !d) {
            result.ids = [];
            for (const id of ids) {
              const file = get(id);
              if (file?.kind === "doc" && !file.trash)
                changes.unshift({ event: "", item: caseCopy(file, result.id) });
            }
          }
          saveTogether(changes);
          if (creatingCase) {
            await importFiles(
              fd
                .getAll("files")
                .filter((f): f is File => f instanceof File && !!f.size),
              result.id,
            );
          }
          close();
          if (!d && kind !== "member" && kind !== "folder") visit(result);
        }}
      >
        <div className="stack">
          <Field
            title={kind === "case" ? "Asunto" : "Nombre"}
            name="name"
            value={d?.name}
            required
          />
          {kind === "case" && (
            <>
              <label>
                Cliente
                <select
                  name="client"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                >
                  <option value="">Sin asignar</option>
                  <option value="new">Registrar nuevo cliente</option>
                  {unavailable && (
                    <option disabled value={clientId}>
                      Cliente no disponible
                    </option>
                  )}
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {[client.name, client.email || client.phone]
                        .filter(Boolean)
                        .join(" · ")}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset hidden={!newClient} disabled={!newClient}>
                <legend>Nuevo cliente</legend>
                <div className="stack">
                  <Field name="newClient" title="Nombre del cliente" required />
                  <Field name="newEmail" title="Correo" type="email" />
                  <Field name="newPhone" title="Teléfono" type="tel" />
                </div>
              </fieldset>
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
                <Field
                  name="place"
                  title="Jurisdicción"
                  value={d?.place ?? p.jurisdiction}
                />
                <Field
                  name="status"
                  title="Etapa"
                  value={d?.status}
                  options={stages}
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
                value={d?.date || m.text || day(1) + "T09:00"}
                required
              />
              <Field
                name="zone"
                title="Zona horaria"
                value={d?.zone || localZone()}
                options={[
                  ...new Set([
                    d?.zone || localZone(),
                    localZone(),
                    "America/Mexico_City",
                    "America/Tijuana",
                    "America/Cancun",
                    "America/Hermosillo",
                    "UTC",
                    ...Intl.supportedValuesOf("timeZone"),
                  ]),
                ]}
              />
              <small>
                Cambiar la zona conserva la hora escrita y cambia el instante.
                Verifica los plazos jurídicos manualmente.
              </small>
              {!d && (
                <>
                  <label>
                    Repetir
                    <select
                      value={repeat}
                      onChange={(e) => setRepeat(e.target.value)}
                    >
                      <option value="">Una vez</option>
                      {["Diaria", "Semanal", "Mensual"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  {repeat && (
                    <label>
                      Total de fechas
                      <input
                        required
                        type="number"
                        min={2}
                        max={52}
                        name="count"
                        defaultValue={4}
                      />
                    </label>
                  )}
                </>
              )}
              {d?.series && (
                <>
                  <Field
                    name="scope"
                    title="Aplicar a"
                    options={[
                      ["one", "Solo esta fecha"],
                      ["series", "Esta fecha y las demás pendientes"],
                    ]}
                  />
                  <small>
                    Serie {d.frequency}. Se desplazan las fechas por el mismo
                    intervalo. Expediente y adjuntos solo cambian en esta fecha.
                  </small>
                </>
              )}
              {warning && <p role="alert">{warning}</p>}
              <div hidden={!warning.includes("ambigua")}>
                <Field
                  title="Hora repetida"
                  name="fold"
                  options={[
                    ["", "Elegir"],
                    ["0", "Primera aparición"],
                    ["1", "Segunda aparición"],
                  ]}
                />
              </div>
              {warning.includes("Conflicto") && (
                <label>
                  <input name="allow" type="checkbox" />
                  Permitir coincidencias de este responsable
                </label>
              )}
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
                  value={d?.owner || p.name}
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
                    value={d?.owner || p.name}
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
        {creatingCase && (
          <details>
            <summary>Documentación opcional</summary>
            <div className="stack">
              <label>
                Incorporar archivos
                <input
                  type="file"
                  multiple
                  name="files"
                  accept=".docx,.pdf,.txt,.md,.jpg,.png"
                />
              </label>
              <small>
                Crear copias desde la biblioteca. Revisa los datos del texto y
                del archivo original. No se copian notas, versiones ni
                encabezados de Estudio.
              </small>
              <Multi items={list("doc")} selected={ids} set={select} />
            </div>
          </details>
        )}
        {kind === "case" && (
          <details open={!creatingCase}>
            <summary>Equipo y permisos</summary>
            <div className="stack">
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
          </details>
        )}
        <div className="end">
          <DialogActions
            label={busy ? "Guardando…" : d ? "Guardar" : "Crear"}
          />{" "}
        </div>
      </form>
    </Modal>
  );
}

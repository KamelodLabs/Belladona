import { tracks } from "../editor/tracked";
import { DocumentReader, ReadButton } from "./reader";
import { askText } from "./store";
import { pendingFields } from "./legal-fields";
import { useState } from "react";
import { Copy, Link2, ExternalLink, Download } from "lucide-react";
import {
  acceptsDelivery,
  deliver,
  isCurrent,
  useApp,
  open,
  go,
  copy,
  save,
  saveTogether,
  update,
  toast,
  download,
} from "./store";
import {
  type Item,
  publish,
  day,
  dateLabel,
  lines,
  row,
  linkStatus,
} from "./model";
import { discardUploads, getFile, importFiles } from "./files";
import { Btn, Field, Multi, DialogActions, Modal, opts, Empty } from "./ui";
export function ShareForm() {
  const { list, get, modal, p } = useApp();
  const record = get(modal?.id);
  const existing = record?.kind === "share" ? record : undefined;
  const matter = get(modal?.matter || existing?.matter)!;
  const [selected, set] = useState(
    existing?.ids || (modal?.parent ? [modal.parent] : []),
  );
  const [previewSummary, showSummary] = useState(!!existing?.summary);
  const [created, done] = useState("");
  const [preview, previewAs] = useState<{
    recipient: string;
    name: string;
    date: string;
    questions: string[];
    request: string;
    download: boolean;
    code: boolean;
  } | null>(null);
  if (p.role === "Lector")
    return <Modal title="Compartir">Tu perfil es de solo lectura.</Modal>;
  if (!matter || matter.kind !== "case" || matter.trash)
    return (
      <Modal title="Compartir">
        Asocia primero el documento a un expediente.
      </Modal>
    );
  if (created)
    return (
      <Modal title="Enlace creado">
        <LinkActions id={created} />
      </Modal>
    );
  return (
    <Modal title="Compartir con el cliente">
      <form
        onChange={() => previewAs(null)}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (existing && !isCurrent(existing))
            return toast(
              "El enlace cambió. Revisa los datos antes de actualizar.",
            );
          const f = new FormData(e.currentTarget),
            v = (k: string) => String(f.get(k) || "");
          const share = {
            ...(existing || row("share", v("name"))),
            name: v("name"),
            matter: matter.id,
            recipient: v("recipient"),
            expires: v("expires"),
            pin: v("pin"),
            ids: selected,
            download: f.has("download"),
            upload: f.has("upload"),
            questions: get(v("form"))?.text,
            summary: f.has("summary") ? matter.text : "",
            tag: v("form"),
            status: "Activo",
            text: v("request"),
          };
          if (
            !share.upload &&
            !share.questions &&
            !share.summary &&
            !selected.length
          )
            return toast("Elige al menos un contenido");
          if (share.expires < day())
            return toast("Elige hoy o una fecha posterior");
          if (share.upload && !share.text)
            return toast("Indica qué archivo necesitas");
          share.copies = publish(
            list("doc").filter((d) => !pendingFields(d)),
            share,
          );
          if (existing?.status === "Revocado")
            return toast("Este enlace fue revocado. Crea uno nuevo.");
          if (share.copies.length !== selected.length) {
            set(share.copies.map((d) => d.id));
            return toast(
              "Se quitaron documentos no disponibles. Revisa la selección.",
            );
          }
          if (save(share, "Enlace preparado")) done(share.id);
        }}
      >
        <b>{matter.name}</b>
        <Field
          title="Nombre del enlace"
          name="name"
          value={existing?.name || "Documentación del asunto"}
          required
        />
        <Field
          title="Destinatario"
          name="recipient"
          value={existing?.recipient || get(matter.client)?.name}
          required
        />
        <label>
          <input
            type="checkbox"
            name="summary"
            checked={previewSummary}
            onChange={(e) => showSummary(e.target.checked)}
          />{" "}
          Incluir resumen del asunto
        </label>
        <small>
          Solo se publica una copia de texto de la versión actual, sin historial
          ni notas privadas. Revisa el texto antes de compartir.
        </small>
        <TrackedNotice
          docs={list("doc").filter((d) => d.matter === matter.id)}
        />
        <Multi
          items={list("doc").filter(
            (d) =>
              d.matter === matter.id &&
              !!d.text &&
              !(d.json && tracks(d.json)) &&
              !(d.kind === "doc" && d.parallel?.review !== undefined) &&
              d.tag !== "Seguimiento" &&
              !pendingFields(d),
          )}
          selected={selected}
          set={(next) => {
            previewAs(null);
            set(next);
          }}
        />
        <div className="pair">
          <label>
            <input
              type="checkbox"
              name="download"
              defaultChecked={existing?.download}
            />{" "}
            Descargar copia
          </label>
          <label>
            <input
              type="checkbox"
              name="upload"
              defaultChecked={existing?.upload}
            />{" "}
            Solicitar archivos
          </label>
        </div>
        <Field
          name="request"
          title="Archivos solicitados"
          value={existing?.text}
          hint="Ej. Identificación vigente"
        />
        <Field
          name="form"
          title="Cuestionario"
          value={existing?.tag || modal?.text}
          options={opts(list("form"))}
        />
        <div className="pair">
          <Field
            name="expires"
            type="date"
            title="Vigente hasta"
            required
            value={existing?.expires || day(15)}
          />
          <Field
            title="Código opcional de demo"
            name="pin"
            value={existing?.pin}
          />
        </div>
        <small>
          {existing
            ? "Se reemplazará el contenido del enlace existente."
            : "Cualquier persona con el enlace y su código, si lo defines, podrá ver el contenido en este navegador."}
        </small>
        <Btn
          className="outline"
          aria-expanded={!!preview}
          onClick={(e) => {
            if (preview) {
              previewAs(null);
              return;
            }
            const form = e.currentTarget.form;
            if (!form) return;
            const values = new FormData(form);
            const field = (key: string) => String(values.get(key) || "");
            previewAs({
              recipient: field("recipient"),
              name: field("name"),
              date: field("expires"),
              questions: lines(get(field("form"))?.text),
              request: values.has("upload")
                ? field("request") || "Adjuntar archivos"
                : "",
              download: values.has("download"),
              code: !!field("pin"),
            });
          }}
        >
          {preview
            ? "Cerrar vista del cliente"
            : "Vista del cliente antes de compartir"}
        </Btn>
        {preview && (
          <div className="clientProof stack">
            <small>
              Vista previa local · {preview.code ? "Con código" : "Sin código"}{" "}
              · {preview.download ? "Descarga permitida" : "Solo consulta"}
            </small>
            <h2>Hola, {preview.recipient}</h2>
            <b>{preview.name}</b>
            <small>Disponible hasta {dateLabel(preview.date)}</small>
            {previewSummary && <p>{matter.text}</p>}
            {publish(
              list("doc").filter(
                (d) => !pendingFields(d) && d.tag !== "Seguimiento",
              ),
              { matter: matter.id, ids: selected },
            ).map((d) => (
              <details key={d.id}>
                <summary>{d.name}</summary>
                <p className="pre">{d.text}</p>
              </details>
            ))}
            {preview.request && <p>Archivos solicitados · {preview.request}</p>}
            {preview.questions.map((q, i) => (
              <p key={i}>
                {i + 1}. {q}
              </p>
            ))}
          </div>
        )}
        {(previewSummary || selected.length > 0) && (
          <details>
            <summary>Revisar el texto que verá el cliente</summary>
            {previewSummary && (
              <article>{matter.text || "Sin resumen"}</article>
            )}
            {publish(
              list("doc").filter((d) => !pendingFields(d)),
              { matter: matter.id, ids: selected },
            ).map((copy) => (
              <article key={copy.id}>
                <b>{copy.name}</b>
                <DocumentReader doc={copy} />
              </article>
            ))}
          </details>
        )}
        <DialogActions
          label={existing ? "Actualizar y publicar" : "Publicar enlace local"}
        />
      </form>
    </Modal>
  );
}
/** Why a document with unresolved changes is missing from the list above. */
export function TrackedNotice({ docs }: { docs: Item[] }) {
  const held = docs.filter((d) => d.json && tracks(d.json));
  const behind = docs.filter(
    (d) => d.kind === "doc" && d.parallel?.review !== undefined,
  );
  if (behind.length)
    return (
      <p role="status">
        No se puede compartir {behind.map((d) => `«${d.name}»`).join(", ")}{" "}
        porque una de sus dos columnas está por revisar. Ponla al día en el
        editor.
      </p>
    );
  return held.length ? (
    <p role="status">
      No se puede compartir {held.map((d) => `«${d.name}»`).join(", ")} porque
      tiene cambios registrados sin resolver. Acéptalos o recházalos en el
      editor.
    </p>
  ) : null;
}
function LinkActions({ id }: { id: string }) {
  const url = location.origin + "/p/" + id;
  return (
    <div className="stack">
      <small>
        Demostración local · funciona en este navegador y perfil. No compartas
        datos reales.
      </small>
      <input
        readOnly
        aria-label="Enlace"
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <div className="flex">
        <Btn className="primary" onClick={() => copy(url)}>
          <Copy />
          Copiar enlace
        </Btn>
        <a className="outline" target="_blank" rel="noreferrer" href={url}>
          <ExternalLink />
          Vista previa
        </a>
      </div>
    </div>
  );
}
export function Shared({ matter }: { matter: string }) {
  const { list, get, p } = useApp();
  const links = list("share").filter((d) => d.matter === matter);
  const deliveries = list("delivery").filter((d) => d.matter === matter);
  return (
    <div className="stack">
      <div className="between">
        <h2>Enlaces del cliente</h2>
        <Btn
          className="primary"
          disabled={p.role === "Lector"}
          onClick={() => open("share", { matter })}
        >
          <Link2 />
          Crear enlace
        </Btn>
      </div>
      {!links.length && (
        <Empty
          title="Aún no hay enlaces"
          hint="Crea uno para recibir documentos o respuestas del cliente."
        />
      )}
      {links.map((d) => (
        <article className="stack" key={d.id}>
          <div className="between">
            <b>
              {d.name} · {d.recipient}
            </b>
            <span className="pill">{linkStatus(d)}</span>
          </div>
          <small>
            Hasta {dateLabel(d.expires)} · {d.ids?.length} documentos{" "}
            {d.upload ? " · Entrega" : ""} {d.download ? " · Descarga" : ""}
          </small>
          {d.status !== "Revocado" && (
            <>
              {linkStatus(d) === "Caducado" ? (
                <small>
                  Modifica la fecha de vencimiento para volver a compartir.
                </small>
              ) : (
                <LinkActions id={d.id} />
              )}
              <div className="flex">
                <Btn
                  className="outline"
                  disabled={p.role === "Lector"}
                  onClick={() => open("share", { id: d.id })}
                >
                  Modificar
                </Btn>
                <Btn
                  className="danger"
                  disabled={p.role === "Lector"}
                  onClick={async () => {
                    if (await askText("¿Revocar el enlace?", "", true))
                      update(d.id, { status: "Revocado" }, "Enlace revocado");
                  }}
                >
                  Revocar
                </Btn>
              </div>
            </>
          )}
        </article>
      ))}
      <h2>Entregas y respuestas</h2>
      {deliveries.map((d) => (
        <article key={d.id} className="stack">
          <b>
            {d.name} · {d.status}
          </b>
          <small>
            {get(d.parent)?.recipient} · {dateLabel(d.at)}
          </small>
          {d.file ? (
            <ReadButton label="Ver entrega" doc={d} />
          ) : (
            <p className="pre">{d.text}</p>
          )}
          <div className="flex">
            {d.file && (
              <Btn onClick={() => getFile(d, true)}>Descargar original</Btn>
            )}
            {p.role !== "Lector" &&
              !["Aceptado", "Sustituido"].includes(d.status || "") && (
                <>
                  <Btn
                    className="primary"
                    onClick={() => {
                      if (!isCurrent(d))
                        return toast("La entrega cambió. Vuelve a revisarla.");
                      saveTogether([
                        {
                          item: row("doc", d.name, {
                            matter: d.matter,
                            text: d.text,
                            json: d.json,
                            file: d.file,
                            size: d.size,
                            format: d.format,
                            status: "Recibido",
                          }),
                          event: "",
                        },
                        {
                          item: { ...d, status: "Aceptado" },
                          event: "Entrega archivada",
                        },
                      ]);
                    }}
                  >
                    Aceptar y archivar
                  </Btn>
                  <Btn
                    onClick={async () => {
                      const review = await askText("Motivo del cambio");
                      if (review)
                        update(
                          d.id,
                          { status: "Corregir", review },
                          "Corrección solicitada",
                        );
                    }}
                  >
                    Pedir corrección
                  </Btn>
                </>
              )}
            {p.role !== "Lector" && d.text && (
              <Btn
                onClick={() => {
                  const doc = row("doc", "Borrador de respuestas", {
                    text: d.text,
                    matter,
                  });
                  if (save(doc)) go("/studio/" + doc.id);
                }}
              >
                Preparar borrador
              </Btn>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
function Attachments({ request }: { request?: string }) {
  const [files, setFiles] = useState<File[]>([]);
  const [over, highlight] = useState(false);
  function change(input: HTMLInputElement, added: File[], remove?: number) {
    const dt = new DataTransfer();
    files.forEach((f, i) => {
      if (i !== remove) dt.items.add(f);
    });
    for (const f of added)
      if (
        !Array.from(dt.files).some(
          (a) =>
            a.name === f.name &&
            a.size === f.size &&
            a.lastModified === f.lastModified,
        )
      )
        dt.items.add(f);
    input.files = dt.files;
    setFiles(Array.from(dt.files));
  }
  return (
    <div className="stack">
      <label
        className={"uploadArea" + (over ? " over" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          highlight(true);
        }}
        onDragLeave={() => highlight(false)}
        onDrop={(e) => {
          e.preventDefault();
          highlight(false);
          change(
            e.currentTarget.querySelector("input")!,
            Array.from(e.dataTransfer.files),
          );
        }}
      >
        <b>{request}</b>
        Arrastra archivos aquí o selecciónalos
        <input
          type="file"
          multiple
          required
          name="files"
          accept=".pdf,.docx,.txt,.md,.jpg,.jpeg,.png"
          onChange={(e) => change(e.target, Array.from(e.target.files || []))}
        />
        <small>PDF, Word, texto o imagen · Máximo 20 MB por archivo</small>
      </label>
      {files.map((f, i) => (
        <div className="between" key={i}>
          <span>
            {f.name} · {Math.ceil(f.size / 1024)} KB
          </span>
          <Btn
            label={"Quitar " + f.name}
            onClick={(e) =>
              change(
                e.currentTarget.form!.querySelector("input[type=file]")!,
                [],
                i,
              )
            }
          >
            Quitar
          </Btn>
        </div>
      ))}
    </div>
  );
}
export function Portal() {
  const { current: s, p, list } = useApp();
  const [allowed, unlock] = useState(""),
    [busy, set] = useState(false);
  const valid = s?.kind === "share" && !s.trash ? s : undefined,
    status = linkStatus(valid);
  const deliveries = list("delivery").filter(
    (d) => d.parent === s?.id && d.matter === s?.matter,
  );
  return (
    <main id="main-content" className="portal stack">
      <div className="between">
        <b className="wordmark">Galeeuz</b>
        {p.firm}
      </div>
      <small>Portal del cliente · Demostración local con datos ficticios</small>
      {!valid || !s || ["Inválido", "Caducado", "Revocado"].includes(status) ? (
        <article>
          <h1>Enlace {status.toLowerCase()}</h1>
          <p>Solicita un enlace nuevo al despacho.</p>
        </article>
      ) : s.pin && allowed !== s.id + s.pin ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (new FormData(e.currentTarget).get("pin") === s.pin)
              unlock(s.id + s.pin);
            else toast("Código incorrecto");
          }}
        >
          <Field title="Código del despacho" name="pin" required />
          <button className="primary">Continuar</button>
        </form>
      ) : (
        <>
          <p>{p.brand}</p>
          <h1>Hola, {s.recipient}</h1>
          <h2>{s.name}</h2>
          <small>
            {status} · Disponible hasta {dateLabel(s.expires)}
          </small>
          <nav className="portalGuide" aria-label="Contenido compartido">
            {!!s.copies?.length && (
              <Btn
                onClick={() =>
                  document
                    .querySelector<HTMLDetailsElement>(
                      ".portal article details",
                    )
                    ?.querySelector("summary")
                    ?.focus()
                }
              >
                Documentos · {s.copies.length}
              </Btn>
            )}
            {(s.upload || s.questions) && (
              <Btn
                onClick={() => {
                  const target = document.querySelector<HTMLElement>(
                    ".portal form h2,.portal article[role=status]",
                  );
                  target?.scrollIntoView({ block: "center" });
                  target?.focus();
                }}
              >
                {status === "Completado" &&
                !deliveries.some((d) => d.status === "Corregir")
                  ? "Ver confirmación"
                  : "Ir a la solicitud"}
              </Btn>
            )}
          </nav>
          {s.summary && <article>{s.summary}</article>}
          {s.copies?.map((d) => (
            <article key={d.id}>
              <details>
                <summary>{d.name}</summary>
                <DocumentReader doc={{ name: d.name, text: d.text }} />
              </details>
              {s.download && (
                <Btn onClick={() => download(d.name + ".txt", d.text || "")}>
                  <Download />
                  Descargar copia
                </Btn>
              )}
            </article>
          ))}
          {deliveries.map((d) => (
            <article key={d.id}>
              {d.name} · {d.status}
              <p>{d.review}</p>
            </article>
          ))}
          {!s.upload && !s.questions && !s.copies?.length && !s.summary && (
            <Empty>No hay contenido disponible.</Empty>
          )}
          {(s.upload || s.questions) &&
            (status !== "Completado" ||
              deliveries.some((d) => d.status === "Corregir")) && (
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const invalid = (f.getAll("files") as File[]).find(
                    (file) =>
                      file.size > 20000000 ||
                      !/[.](pdf|docx|txt|md|png|jpe?g)$/i.test(file.name),
                  );
                  if (invalid)
                    return toast(
                      invalid.name + " · Revisa el formato o tamaño",
                    );
                  if (busy) return;
                  set(true);
                  const staged: Item[] = [];
                  let sent = false;
                  try {
                    if (s.upload) {
                      const ids = await importFiles(
                        f.getAll("files") as File[],
                        s.matter,
                        s.id,
                        { share: s, staged },
                      );
                      if (
                        !ids.length ||
                        ids.length !== f.getAll("files").length
                      )
                        return;
                    }
                    if (!acceptsDelivery(s))
                      return toast(
                        "La solicitud cambió. Revisa el enlace antes de enviar.",
                      );
                    const changes = staged.map((item) => ({
                      item,
                      event: "Archivo entregado",
                    }));
                    if (s.questions)
                      changes.push({
                        event: "",
                        item: row("delivery", "Respuestas · " + s.name, {
                          matter: s.matter,
                          parent: s.id,
                          text: lines(s.questions)
                            .map((q, i) => q + "\n" + f.get("q" + i))
                            .join("\n\n"),
                          status: "Por revisar",
                        }),
                      });
                    for (const d of deliveries)
                      if (d.status === "Corregir")
                        changes.push({
                          item: { ...d, status: "Sustituido" },
                          event: "",
                        });
                    changes.push({
                      item: { ...s, status: "Completado" },
                      event: "Entrega recibida",
                    });
                    sent = await deliver(changes);
                  } finally {
                    if (!sent)
                      await discardUploads(staged).catch(() =>
                        toast(
                          "Entrega sin enviar. No se pudieron retirar los archivos temporales.",
                        ),
                      );
                    set(false);
                  }
                }}
              >
                <h2 tabIndex={-1}>Solicitudes pendientes</h2>
                <fieldset className="stack" disabled={busy}>
                  {s.upload && <Attachments request={s.text} />}
                  {lines(s.questions).map((q, i) => (
                    <Field key={i} title={q} name={"q" + i} required area />
                  ))}
                </fieldset>
                <button className="primary" disabled={busy}>
                  {busy ? "Enviando…" : "Enviar al despacho"}
                </button>
              </form>
            )}
          {status === "Completado" &&
            !deliveries.some((d) => d.status === "Corregir") && (
              <article role="status" tabIndex={-1}>
                Gracias. El despacho recibió tu entrega.
              </article>
            )}
        </>
      )}
    </main>
  );
}

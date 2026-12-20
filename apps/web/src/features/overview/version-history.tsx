import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { useState } from "react";
import { diffWordsWithSpace } from "diff";
import { snapshot, type Version, type Item } from "./model";
import { canRestore, askText, toast, update, useApp } from "./store";
import { extensions } from "./extensions";
import { plain } from "./files";
import { Btn } from "./ui";

function Preview({ version, index }: { version: Version; index: number }) {
  const preview = useEditor({
    content: version.json || plain(version.text),
    editable: false,
    immediatelyRender: false,
    extensions,
  });
  return (
    <div
      className="revisionPreview"
      role="region"
      aria-label={"Vista previa de v" + (index + 1)}
    >
      <EditorContent editor={preview} />
    </div>
  );
}

function Changes({ before, after }: { before: Version; after: Version }) {
  const diff = diffWordsWithSpace(before.text, after.text, {
    timeout: 150,
    maxEditLength: 6000,
  });
  if (!diff)
    return (
      <p>No se pudo comparar todo el texto. Consulta las vistas previas.</p>
    );
  if (before.text === after.text) {
    const rich = before.json && after.json;
    return (
      <p role="status">
        {!rich
          ? "Texto idéntico. No hay formato guardado para comparar ambas versiones."
          : JSON.stringify(before.json) === JSON.stringify(after.json)
            ? "Sin diferencias."
            : "El texto coincide, pero cambiaron el formato, los campos o la estructura."}
      </p>
    );
  }
  const count = (key: "added" | "removed") =>
    diff.reduce(
      (sum, part) =>
        sum +
        (part[key] ? part.value.match(/[\p{L}\p{N}]+/gu)?.length || 0 : 0),
      0,
    );
  const added = count("added"),
    removed = count("removed");
  return (
    <section
      role="region"
      aria-label="Cambios de texto"
      className="revisionDiff"
    >
      <div className="flex" role="status">
        <span>
          + {added} {added === 1 ? "palabra añadida" : "palabras añadidas"}
        </span>
        <span>
          − {removed}{" "}
          {removed === 1 ? "palabra eliminada" : "palabras eliminadas"}
        </span>
      </div>
      <p className="pre" tabIndex={0}>
        {diff.map((part, i) =>
          part.added ? (
            <ins key={i} aria-label={"Adición: " + part.value}>
              {part.value}
            </ins>
          ) : part.removed ? (
            <del key={i} aria-label={"Eliminación: " + part.value}>
              {part.value}
            </del>
          ) : (
            part.value
          ),
        )}
      </p>
      <small>Comparación de texto. Revisa el formato en la vista previa.</small>
    </section>
  );
}

export function VersionHistory({
  doc,
  ed,
  tracking,
  save,
}: {
  doc: Item;
  ed: Editor;
  tracking: boolean;
  save: (name?: string) => void;
}) {
  const { p } = useApp();
  const history = doc.versions || [];
  const [label, setLabel] = useState("");
  const [preview, view] = useState<number>();
  const [base, from] = useState(String(Math.max(0, history.length - 1)));
  const [target, to] = useState("current");
  const versions: Version[] = [
    ...history,
    { name: doc.name, text: doc.text || "", json: doc.json, at: doc.at },
  ];
  const options = versions.map((v, index) =>
    index === history.length
      ? { id: "current", title: "Borrador actual", version: v }
      : {
          id: String(index),
          title: "v" + (index + 1) + " · " + (v.label || v.name),
          version: v,
        },
  );
  const left = options.find((o) => o.id === base);
  const right = options.find((o) => o.id === target);
  const disabled = tracking || !ed.isEditable || p.role === "Lector";

  async function restore(v: Version, i: number) {
    if (disabled) return;
    const original = ed.state.doc;
    if (
      !(await askText(
        "¿Restaurar v" +
          (i + 1) +
          " de " +
          doc.name +
          "? Se conservará el borrador como v" +
          (history.length + 1) +
          " y se creará v" +
          (history.length + 2) +
          " con el contenido recuperado.",
        "",
        true,
      ))
    )
      return;
    if (
      ed.isDestroyed ||
      !ed.isEditable ||
      original !== ed.state.doc ||
      !canRestore(doc)
    )
      return toast(
        "No se pudo verificar la versión actual. Revisa los cambios y el almacenamiento antes de restaurar.",
      );
    const backup = snapshot(
      doc,
      p.name,
      "Borrador antes de restaurar v" + (i + 1),
    );
    let notes = doc.notes;
    try {
      // Persist both snapshots and the new body together, not via normal autosave.
      const ok = ed
        .chain()
        .command(({ tr }) => {
          closeHistory(tr);
          return true;
        })
        .setContent(v.json || plain(v.text), {
          emitUpdate: false,
          errorOnInvalidContent: true,
        })
        .command(({ tr }) => {
          notes = doc.notes?.map((n) =>
            n.done
              ? n
              : {
                  ...n,
                  from: tr.mapping.map(n.from, 1),
                  to: tr.mapping.map(n.to, -1),
                },
          );
          return true;
        })
        .run();
      if (!ok)
        return toast("No se pudo recuperar el contenido de esta versión.");
    } catch {
      return toast("La versión no es compatible con este editor.");
    }
    const body = {
      json: ed.getJSON(),
      text: ed.getText({ blockSeparator: "\n" }),
    };
    const restored = snapshot(
      { ...doc, ...body },
      p.name,
      "Restaurada desde v" + (i + 1),
    );
    update(
      doc.id,
      {
        ...body,
        notes,
        status: "Guardado",
        versions: [...history, backup, restored],
      },
      "Versión restaurada",
    );
    from(String(history.length));
    to(String(history.length + 1));
    view(undefined);
  }

  return (
    <div className="versionHistory stack">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (disabled) return;
          save(label);
          setLabel("");
          from(String(history.length));
          to("current");
        }}
      >
        <label>
          Nombre de la versión
          <input
            disabled={disabled}
            value={label}
            maxLength={100}
            placeholder="Opcional · Revisión del cliente"
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <button className="outline" disabled={disabled}>
          Guardar instantánea
        </button>
      </form>
      {disabled && (
        <small>
          {tracking
            ? "Finaliza el seguimiento para guardar o restaurar versiones."
            : "El historial está en modo de lectura."}
        </small>
      )}
      {!history.length ? (
        <p>
          Guarda la primera versión para compararla con tus próximos cambios.
        </p>
      ) : (
        <>
          <strong>Comparar versiones</strong>
          <label>
            Versión de origen
            <select value={base} onChange={(e) => from(e.target.value)}>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Versión de destino
            <select value={target} onChange={(e) => to(e.target.value)}>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
          </label>
          {base === target ? (
            <small role="status">Selecciona dos versiones distintas.</small>
          ) : (
            left &&
            right && <Changes before={left.version} after={right.version} />
          )}
          <strong>Historial</strong>
          <ol className="timeline">
            {history
              .map((v, i) => (
                <li key={i}>
                  <b>
                    v{i + 1} · {v.label || v.name}
                  </b>
                  <small>
                    {v.author || "Autor no registrado"} ·{" "}
                    <time dateTime={new Date(v.at).toISOString()}>
                      {new Date(v.at).toLocaleString("es-MX", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </time>
                  </small>
                  <div className="flex">
                    <Btn
                      aria-expanded={preview === i}
                      label={"Vista previa de v" + (i + 1)}
                      onClick={() => view(preview === i ? undefined : i)}
                    >
                      Vista previa
                    </Btn>
                    <Btn disabled={disabled} onClick={() => restore(v, i)}>
                      Restaurar
                    </Btn>
                  </div>
                  {preview === i && <Preview version={v} index={i} />}
                </li>
              ))
              .reverse()}
          </ol>
        </>
      )}
    </div>
  );
}

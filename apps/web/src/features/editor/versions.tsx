import type { Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { Button } from "../../shared/ui";
import { mapNote } from "../overview/comment-anchors";
import { plain } from "../overview/files";
import { snapshot, type Item, type Version } from "../overview/model";
import {
  askText,
  canRestore,
  go,
  toast,
  update,
  useApp,
} from "../overview/store";
import { withClauseHeadings } from "../overview/clauses";
import { liveText, stamp } from "./tracked";

const words = (value: unknown) =>
  typeof value === "string" ? value.slice(0, 300) : "";
const date = (at: number, time: boolean) =>
  stamp(at).toLocaleString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(time && { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  });

/** The current text and every saved version, newest first. */
export function versionRows(doc: Item) {
  const history = doc.versions || [];
  const current = {
    index: history.length,
    title: "Actual",
    meta: [words(doc.origin).split(" · ")[0], date(doc.at, false)]
      .filter(Boolean)
      .join(" · "),
    summary: words(doc.summary),
  };
  const saved = history.map((v, index) => ({
    index,
    title: words(v.label) || words(v.origin) || "Sin nombre",
    meta: (words(v.author) || "Autor no registrado") + " · " + date(v.at, true),
    summary: words(v.summary),
  }));
  return [current, ...saved.reverse()];
}

// Only the internal history view receives running text. Public copies and
// citations continue to render the body of their own snapshot.
function runningText(
  source: Pick<Version, "paper">,
  target?: Pick<Version, "paper">,
) {
  return (["header", "footer"] as const).flatMap((key) => {
    const header = key === "header";
    const label = header ? "Encabezado" : "Pie de página";
    const absent = header ? "Sin encabezado" : "Sin pie de página";
    const from = source.paper?.[key] || "";
    const to = target?.paper?.[key] || "";
    const display = (text: string) => (text ? "«" + text + "»" : absent);
    if (target && from === to) return [];
    return [
      { label, from: display(from), to: target ? display(to) : undefined },
    ];
  });
}
function restoreDetails(doc: Item, v: Version, i: number) {
  const rows = runningText(doc, v);
  const last = doc.versions?.length || 0;
  const message =
    "Se conservará el borrador como v" +
    (last + 1) +
    " y se creará v" +
    (last + 2) +
    " con el contenido recuperado.";
  if (!rows.length) return message;
  return [
    message,
    "Cambios al imprimir o descargar Word:",
    ...rows.map(
      (row) =>
        row.label + "\nActual: " + row.from + "\nv" + (i + 1) + ": " + row.to,
    ),
  ].join("\n\n");
}

export function Versions({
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
  const [selected, select] = useState<number>();
  const disabled = tracking || !ed.isEditable || p.role === "Lector";

  // Naming the current text saves it; naming a saved one only relabels it.
  async function name(index: number) {
    if (disabled) return;
    const label = (
      await askText("Nombre de la versión", history[index]?.label || "")
    )?.trim();
    if (!label) return;
    // Rows shift under a new version: none stays open.
    select(undefined);
    if (!canRestore(doc))
      return toast(
        "Verifica los cambios y el almacenamiento antes de guardar.",
      );
    if (index === history.length) return save(label.slice(0, 100));
    update(
      doc.id,
      {
        versions: history.map((v, i) =>
          i === index ? { ...v, label: label.slice(0, 100) } : v,
        ),
      },
      "Versión renombrada",
    );
  }

  async function restore(v: Version, i: number) {
    if (disabled) return;
    const original = ed.state.doc;
    if (
      !(await askText(
        "¿Restaurar v" + (i + 1) + " de " + doc.name + "?",
        restoreDetails(doc, v, i),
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
    const backup = {
      ...snapshot(doc, p.name, "Borrador antes de restaurar v" + (i + 1)),
      origin: doc.origin,
      summary: doc.summary,
    };
    let notes = doc.notes;
    try {
      // Persist both snapshots and the new body together, not via normal autosave.
      const ok = ed
        .chain()
        .command(({ tr }) => {
          closeHistory(tr);
          return true;
        })
        .setContent(withClauseHeadings(v.json || plain(v.text)), {
          emitUpdate: false,
          errorOnInvalidContent: true,
        })
        .command(({ tr }) => {
          notes = doc.notes?.map((n) => mapNote(n, tr));
          return true;
        })
        .run();
      if (!ok || ed.state.doc === original)
        return toast("No se pudo recuperar el contenido de esta versión.");
    } catch {
      return toast("La versión no es compatible con este editor.");
    }
    update(
      doc.id,
      {
        paper: v.paper,
        ...(doc.parallel &&
          v.parallel && {
            parallel: { ...doc.parallel, json: v.parallel, review: undefined },
          }),
        json: ed.getJSON(),
        text: liveText(ed.schema, ed.getJSON()),
        notes,
        origin: v.origin,
        summary: "Restaurada desde v" + (i + 1) + ".",
        status: "Guardado",
        versions: [...history, backup],
      },
      "Versión restaurada",
    );
    select(undefined);
  }

  return (
    <div className="ed-versions">
      {disabled && (
        <small>
          {tracking
            ? "Finaliza el seguimiento para nombrar o restaurar versiones."
            : "Historial de solo lectura."}
        </small>
      )}
      <ol>
        {versionRows(doc).map(({ index, title, meta, summary }) => {
          const open = selected === index;
          const saved = history[index];
          return (
            <li key={index} data-open={open || undefined}>
              <button
                type="button"
                className="ed-version-row"
                aria-expanded={open}
                onClick={() => select(open ? undefined : index)}
              >
                <b>v{index + 1}</b>
                <b>{title}</b>
                <span>{meta}</span>
                {summary && <span>{summary}</span>}
              </button>
              {open && (
                <div className="ed-version-actions">
                  {saved && (
                    <>
                      {!p.external && (
                        <Button
                          variant="primary"
                          onClick={() =>
                            go(`/compare/${doc.id}/${doc.id}/${index}`)
                          }
                        >
                          Comparar con actual
                        </Button>
                      )}
                      <Button
                        disabled={disabled}
                        onClick={() => void restore(saved, index)}
                      >
                        Restaurar
                      </Button>
                    </>
                  )}
                  <Button
                    variant="ghost"
                    icon={Pencil}
                    disabled={disabled}
                    onClick={() => void name(index)}
                  >
                    Nombrar versión
                  </Button>
                  {saved && (
                    <small>
                      Restaurar crea la v{history.length + 2} con este
                      contenido. No se borra ninguna versión.
                    </small>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The trash: 30 days, restore, and deleting for good. */
import { Info } from "lucide-react";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button, DialogFrame, TextField } from "@/shared/ui";
import type { trashRows } from "./model";

export type TrashRow = ReturnType<typeof trashRows>[number];

const short = (at: number | string) =>
  new Date(typeof at === "string" ? at + "T12:00" : at).toLocaleDateString(
    "es-MX",
    { day: "numeric", month: "short" },
  );
const full = (day: string) =>
  new Date(day + "T12:00").toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export function TrashTable({
  rows,
  readOnly,
  onRestore,
  onPurge,
}: {
  rows: TrashRow[];
  readOnly: boolean;
  onRestore: (row: TrashRow) => void;
  onPurge: (row: TrashRow) => void;
}) {
  return (
    <div className="dc-trash">
      <p className="dc-rule">
        <Info aria-hidden="true" />
        Los documentos eliminados se conservan 30 días y después se borran
        solos. Solo un administrador puede borrarlos antes.
      </p>
      {rows.length ? (
        <table className="dc-table dc-trashed">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Expediente</th>
              <th>Eliminado por</th>
              <th>Se borra</th>
              <th>
                <span className="visually-hidden">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.doc.id}>
                <td>{row.doc.name}</td>
                <td>{row.matter}</td>
                <td>
                  {row.deleted.by} · {short(row.deleted.at)}
                </td>
                <td>{full(row.purgeOn)}</td>
                <td>
                  {!readOnly && (
                    <span className="dc-acts">
                      <Button size="compact" onClick={() => onRestore(row)}>
                        Restaurar
                      </Button>
                      {row.canPurge && (
                        <Button
                          size="compact"
                          variant="ghost"
                          className="dc-delete"
                          onClick={() => onPurge(row)}
                        >
                          Eliminar
                        </Button>
                      )}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="dc-none">La papelera está vacía.</p>
      )}
    </div>
  );
}
/** A modal on the native dialog that gives the focus back when it closes. */
function Ask({
  className,
  label,
  onCancel,
  children,
}: {
  className: string;
  label: string;
  onCancel: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const trigger = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      role="alertdialog"
      aria-labelledby={label}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      {children}
    </dialog>
  );
}

export function TrashDialog({
  names,
  onCancel,
  onConfirm,
}: {
  names: string[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const id = useId();
  const one = names.length === 1;
  return (
    <Ask className="mx-confirm dc-danger" label={id} onCancel={onCancel}>
      <h2 id={id}>
        Eliminar {one ? "«" + names[0] + "»" : names.length + " documentos"}
      </h2>
      <h3>Qué sucederá</h3>
      <ul>
        <li>
          <Mark />
          {one
            ? "Pasa a la Papelera con sus versiones. Puedes restaurarlo durante 30 días."
            : "Pasan a la Papelera con sus versiones. Puedes restaurarlos durante 30 días."}
        </li>
        <li>
          <Mark />
          Queda registrado en la actividad del expediente.
        </li>
      </ul>
      <h3>Qué no sucederá</h3>
      <ul data-no>
        <li>
          <Mark no />
          El agente nunca elimina ni archiva: esta acción siempre la confirma
          una persona.
        </li>
      </ul>
      <p>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button variant="destroy" onClick={onConfirm}>
          Mover a la papelera
        </Button>
      </p>
    </Ask>
  );
}

const Mark = ({ no }: { no?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="dc-mark">
    <path d={no ? "M18 6 6 18M6 6l12 12" : "M20 6 9 17l-5-5"} />
  </svg>
);

export function PurgeDialog({
  row,
  onCancel,
  onConfirm,
}: {
  row: TrashRow;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const id = useId();
  const [typed, type] = useState("");
  const sure = typed.trim() === "ELIMINAR";
  return (
    <Ask className="ui-dialog dc-purge" label={id} onCancel={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (sure) onConfirm();
        }}
      >
        <DialogFrame
          title="Eliminar definitivamente"
          titleId={id}
          onClose={onCancel}
          footer={
            <>
              <Button variant="ghost" onClick={onCancel}>
                Cancelar
              </Button>
              <Button type="submit" variant="danger" disabled={!sure}>
                Eliminar para siempre
              </Button>
            </>
          }
        >
          <p>
            «{row.doc.name}» y{" "}
            {row.versions === 1
              ? "su versión se borran"
              : "sus " + row.versions + " versiones se borran"}{" "}
            para siempre. No se puede deshacer. Las respuestas que lo citaron
            conservan la referencia, sin el texto.
          </p>
          <TextField
            label="Escribe ELIMINAR para confirmar"
            value={typed}
            onChange={(e) => type(e.target.value)}
            autoComplete="off"
          />
          <small>
            Solo administradores. El agente no puede hacer esta acción. Queda en
            el registro de auditoría con tu nombre.
          </small>
        </DialogFrame>
      </form>
    </Ask>
  );
}

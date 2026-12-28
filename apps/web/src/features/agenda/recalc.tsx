/** A change never moves a date by itself (`jA8Z7`, `Hqvdq`). */
import {
  ArrowRight,
  Check,
  Info,
  Minus,
  PencilLine,
  RefreshCw,
} from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Button } from "@/shared/ui";
import { dayMonth } from "./model";
import type { Recalculation } from "./stored";

export function RecalcDialog({
  change,
  allowed,
  apply,
  onClose,
}: {
  change: Recalculation;
  allowed: boolean;
  apply: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const count = change.items.filter((i) => i.result === "changes").length;
  const { cause } = change;
  return (
    <dialog
      ref={ref}
      className="ag-recalc"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id={id} tabIndex={-1} autoFocus>
        {change.title}
      </h2>
      <p>{change.subtitle}</p>
      <div className="ag-cause">
        <b>{cause.label}</b>
        <span>{cause.from}</span>
        <ArrowRight aria-hidden="true" />
        <b>{cause.to}</b>
        <span className="ag-cite">
          {cause.number !== undefined && <i>{cause.number}</i>}
          {cause.source}
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Plazo</th>
            <th>Actual</th>
            <th aria-hidden="true" />
            <th>Nueva</th>
            <th>Resultado</th>
          </tr>
        </thead>
        <tbody>
          {change.items.map((item) => (
            <tr key={item.id} data-result={item.result}>
              <td>
                <b>{item.name}</b>
                <small>{item.why}</small>
              </td>
              <td>{dayMonth(item.current)}</td>
              <td aria-hidden="true">
                {item.result === "changes" ? <ArrowRight /> : <Minus />}
              </td>
              <td>{dayMonth(item.next)}</td>
              <td>
                <span>
                  {item.result === "changes" ? (
                    <RefreshCw aria-hidden="true" />
                  ) : item.result === "kept_manual" ? (
                    <PencilLine aria-hidden="true" />
                  ) : (
                    <Check aria-hidden="true" />
                  )}
                  {item.result === "changes" ? "Cambia" : "Se mantiene"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ag-note">
        <Info aria-hidden="true" />
        {change.note}
      </p>
      <div className="ag-recalc-foot">
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="primary" disabled={!allowed || !count} onClick={apply}>
          Aplicar {count === 1 ? "1 cambio" : count + " cambios"}
        </Button>
      </div>
    </dialog>
  );
}

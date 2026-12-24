import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "@/shared/ui";

/** Nothing leaves the firm without this: what will happen, and to whom. */
export function Confirm({
  title,
  action,
  confirm,
  cancel,
  above,
  children,
}: {
  title: string;
  action: string;
  confirm: () => void;
  cancel: () => void;
  /** A check drawn over the card. */
  above?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="rq-confirm"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      {above}
      <div className="rq-confirm-card">
        <h2 id={id}>{title}</h2>
        {children}
        <div className="rq-confirm-foot">
          <Button variant="ghost" onClick={cancel}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={confirm}>
            {action}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

import { useEffect, type FormEvent, type ReactNode } from "react";
import { Button } from "@/shared/ui";
import { go } from "../overview/store";

export function Page({
  wide,
  children,
}: {
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main id="main-content" className="ac">
      <div className={wide ? "ac-column ac-wide" : "ac-column"}>{children}</div>
    </main>
  );
}

export function Heading({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <>
      <h1>{title}</h1>
      <p className="ac-sub">{children}</p>
    </>
  );
}

/** A read that has not answered yet, or that failed. */
export function Waiting({
  error,
  retry,
}: {
  error?: string;
  retry: () => void;
}) {
  if (!error)
    return (
      <p className="ac-help" role="status">
        Cargando…
      </p>
    );
  return (
    <>
      <Failed message={error} />
      <Button className="ac-fit" onClick={retry}>
        Reintentar
      </Button>
    </>
  );
}

export function Failed({ message }: { message: string }) {
  return (
    message && (
      <p className="ac-alert" role="alert">
        {message}
      </p>
    )
  );
}

export function Redirect({ to }: { to: string }) {
  useEffect(() => go(to), [to]);
  return null;
}

export const submit = (run: () => void) => (event: FormEvent) => {
  event.preventDefault();
  run();
};

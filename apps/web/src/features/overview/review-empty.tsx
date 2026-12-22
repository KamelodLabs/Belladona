import type { ReactNode } from "react";

/** First run: nothing exists yet, so there is nothing to search or filter. */
export function FirstRun({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <section className="firstRun" aria-labelledby="firstRunTitle">
      <h2 id="firstRunTitle">{title}</h2>
      <p>{children}</p>
      {action}
    </section>
  );
}

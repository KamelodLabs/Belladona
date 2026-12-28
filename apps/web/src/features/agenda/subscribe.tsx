import { Copy, Lock, RefreshCw, Rss } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/shared/ui";
import { errorMessage } from "@/shared/use-load";
import { copy, decide, toast, useApp } from "../overview/store";
import { writePrefs } from "./actions";
import { canWrite } from "./model";
import { localFeed, serverFeed } from "./port";

/** A private, read-only link. The server builds and serves the calendar. */
export function Subscribe() {
  const { p } = useApp();
  const id = useId();
  const [open, set] = useState(false);
  const allowed = canWrite(p);
  // The server issues and reads the token again; locally it is a preference.
  const feed = serverFeed ?? localFeed((values) => writePrefs(p, values));
  const issue = () =>
    void decide("feed", () => feed.issue()).catch((error) =>
      toast(errorMessage(error)),
    );
  const stored = /^[a-z0-9]{8,64}$/.test(p.agendaFeed ?? "")
    ? p.agendaFeed
    : undefined;
  return (
    <>
      <button
        type="button"
        className="ag-subscribe"
        popoverTarget={id}
        disabled={!allowed}
      >
        <Rss aria-hidden="true" />
        Suscribirse al calendario
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-labelledby={id + "-title"}
        className="ag-feed"
        onToggle={(e) => {
          set(e.newState === "open");
          // Under its button, flush with its right edge.
          const by = document.querySelector(".ag-subscribe");
          if (e.newState === "open" && by) {
            const box = by.getBoundingClientRect();
            const height = e.currentTarget.offsetHeight;
            const top = Math.min(box.bottom - 9, innerHeight - height - 8);
            e.currentTarget.style.top = Math.max(8, top) + "px";
            e.currentTarget.style.right =
              document.documentElement.clientWidth - box.right + 1 + "px";
          }
          if (e.newState === "open" && !stored) issue();
        }}
      >
        {allowed && stored && (
          <>
            <h2 id={id + "-title"}>Suscribirse al calendario</h2>
            <p>
              Ve tus fechas en Outlook, Google Calendar o Apple Calendar. Es de
              solo lectura: lo que cambies allá no regresa a Galeeuz.
            </p>
            <div className="ag-feed-link">
              <input
                className="ui-field-box"
                readOnly
                tabIndex={open ? 0 : -1}
                aria-label="Enlace del calendario"
                value={`galeeuz.mx/agenda/${stored.slice(0, 4)}…${stored.slice(-4)}.ics`}
              />
              <Button
                variant="primary"
                icon={Copy}
                onClick={() => copy(`https://galeeuz.mx/agenda/${stored}.ics`)}
              >
                Copiar enlace
              </Button>
            </div>
            <p className="ag-feed-lock">
              <Lock aria-hidden="true" />
              Incluye mis asuntos. Quien tenga este enlace puede ver títulos y
              expedientes.
            </p>
            <div className="ag-feed-renew">
              <Button variant="ghost" icon={RefreshCw} onClick={issue}>
                Regenerar enlace
              </Button>
              <p>
                El enlace anterior dejará de actualizarse en todos los
                dispositivos.
              </p>
            </div>
          </>
        )}
      </div>
    </>
  );
}

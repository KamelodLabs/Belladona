/** The upload tray: it stays across pages until each file is settled. */
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleDashed,
  CircleX,
  Copy,
  RefreshCw,
  X,
} from "lucide-react";
import { useState } from "react";
import { Button, IconButton, Tag } from "@/shared/ui";
import { fileKind } from "./model";

const states = [
  "uploading",
  "processing",
  "queued",
  "ready",
  "duplicate",
  "failed",
] as const;
export type Upload = {
  id: string;
  name: string;
  state: (typeof states)[number];
  progress?: number;
  /** The line under the name, such as `Listo · 14 páginas`. */
  detail?: string;
};

const fields: Record<keyof Upload, (v: unknown) => boolean> = {
  id: (v) => typeof v === "string",
  name: (v) => typeof v === "string",
  state: (v) => states.includes(v as Upload["state"]),
  progress: (v) => v === undefined || (typeof v === "number" && v >= 0),
  detail: (v) => v === undefined || typeof v === "string",
};

/** Uploads another session reports. Anything unexpected shows nothing. */
export function parseUploads(raw = "[]"): Upload[] {
  try {
    const list: unknown = JSON.parse(raw);
    const valid = (x: unknown) =>
      !!x &&
      typeof x === "object" &&
      Object.keys(x).every((k) => Object.hasOwn(fields, k)) &&
      Object.entries(fields).every(([k, ok]) =>
        ok((x as Record<string, unknown>)[k]),
      );
    return Array.isArray(list) && list.every(valid) ? list : [];
  } catch {
    return [];
  }
}

export function UploadTray({
  title,
  estimate,
  items,
  on,
}: {
  title: string;
  /** Said only when the server estimates it. */
  estimate?: string;
  items: Upload[];
  on: {
    version: (id: string) => void;
    keep: (id: string) => void;
    retry: (id: string) => void;
    drop: (id: string) => void;
  };
}) {
  const [closed, close] = useState(false);
  if (!items.length) return null;
  const done = items.every((f) => ["ready", "queued"].includes(f.state));
  return (
    <section className="dc-tray" aria-label="Subidas">
      <header>
        <h2>{title}</h2>
        <IconButton
          label={closed ? "Mostrar subidas" : "Ocultar subidas"}
          icon={closed ? ChevronUp : ChevronDown}
          size="compact"
          aria-expanded={!closed}
          onClick={() => close(!closed)}
        />
        {done && (
          <IconButton
            label="Cerrar subidas"
            icon={X}
            size="compact"
            onClick={() => items.forEach((f) => on.drop(f.id))}
          />
        )}
      </header>
      {!closed && (
        <>
          <p>
            {estimate && <span>{estimate}</span>}
            <span>PDF, DOCX, JPG y PNG</span>
          </p>
          <ul>
            {items.map((f) => {
              const running =
                f.state === "uploading" || f.state === "processing";
              return (
                <li key={f.id} data-state={f.state}>
                  <Tag>{fileKind(f.name)}</Tag>
                  <b>{f.name}</b>
                  {f.state === "ready" ? (
                    <CircleCheck aria-label="Listo" />
                  ) : f.state === "queued" ? (
                    <CircleDashed aria-label="En cola" />
                  ) : f.state === "duplicate" ? (
                    <Copy aria-label="Duplicado" />
                  ) : f.state === "failed" ? (
                    <CircleX aria-label="Con error" />
                  ) : (
                    <IconButton
                      label={"Cancelar " + f.name}
                      icon={X}
                      size="compact"
                      onClick={() => on.drop(f.id)}
                    />
                  )}
                  {running && (
                    <div
                      className="ui-progress"
                      role="progressbar"
                      aria-label={f.name}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={f.progress}
                    >
                      <span style={{ inlineSize: (f.progress ?? 0) + "%" }} />
                    </div>
                  )}
                  {f.detail && <p aria-live="polite">{f.detail}</p>}
                  {f.state === "duplicate" && (
                    <div>
                      <Button size="compact" onClick={() => on.version(f.id)}>
                        Guardar como versión
                      </Button>
                      <Button
                        variant="ghost"
                        size="compact"
                        onClick={() => on.keep(f.id)}
                      >
                        Conservar ambos
                      </Button>
                    </div>
                  )}
                  {f.state === "failed" && (
                    <div>
                      <Button
                        size="compact"
                        icon={RefreshCw}
                        onClick={() => on.retry(f.id)}
                      >
                        Reintentar
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

import { useState } from "react";
import type { ClientDelivery } from "./client-portal";
import { readDocumentParagraphs } from "./document-versions";
import styles from "./overview.module.css";

export function DeliveryReview({
  delivery,
  onReturn,
}: {
  delivery: ClientDelivery;
  onReturn: (observation: NonNullable<ClientDelivery["observation"]>) => void;
}) {
  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [excerpt, setExcerpt] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <form
      className={styles.workflowPanel}
      onSubmit={(event) => {
        event.preventDefault();
        const note = String(
          new FormData(event.currentTarget).get("note") ?? "",
        ).trim();
        if (note && excerpt.trim()) onReturn({ note, excerpt: excerpt.trim() });
      }}
    >
      <strong>{delivery.file.name}</strong>
      {delivery.observation ? (
        <p role="status">Corrección solicitada: {delivery.observation.note}</p>
      ) : (
        <>
          {!paragraphs.length && (
            <button
              type="button"
              className={styles.btnGhost}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  setParagraphs(await readDocumentParagraphs(delivery.file));
                } catch (cause) {
                  setError(
                    cause instanceof Error
                      ? cause.message
                      : "No se pudo leer el documento.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Leyendo…" : "Mostrar párrafos"}
            </button>
          )}
          {error && (
            <p role="status">
              {error} Puedes indicar el fragmento manualmente.
            </p>
          )}
          {paragraphs.length > 0 && (
            <label className={styles.formField}>
              Párrafo del archivo
              <select
                className={styles.formInput}
                defaultValue=""
                onChange={(event) =>
                  setExcerpt(paragraphs[Number(event.target.value)] ?? "")
                }
              >
                <option value="" disabled>
                  Selecciona un párrafo
                </option>
                {paragraphs.map((paragraph, index) => (
                  <option key={index} value={index}>
                    {paragraph.slice(0, 100)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={styles.formField}>
            Fragmento a corregir
            <textarea
              className={styles.formInput}
              rows={3}
              value={excerpt}
              onChange={(event) => setExcerpt(event.target.value)}
              required
            />
          </label>
          <label className={styles.formField}>
            Observación
            <textarea
              className={styles.formInput}
              name="note"
              rows={2}
              required
            />
          </label>
          <button type="submit" className={styles.btnSecondary}>
            Solicitar corrección
          </button>
        </>
      )}
    </form>
  );
}

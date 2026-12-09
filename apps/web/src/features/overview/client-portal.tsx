import Image from "next/image";
import { useRef, useState } from "react";
import type { SavedBuilder } from "./chat-builders";
import styles from "./overview.module.css";

type PortalCase = {
  id: string;
  folio: string;
  title: string;
  stage: string;
  nextDeadline: string;
  pendingDocument?: string;
  latestActivity?: { fecha: string; descripcion: string };
  questionnaire?: SavedBuilder;
};

export type ClientDelivery = {
  request: string;
  file: File;
  observation?: { note: string; excerpt: string };
};

export function ClientPortal({
  client,
  cases,
  deliveries,
  answers,
  onAnswers,
  onDelivery,
}: {
  client: string;
  cases: PortalCase[];
  deliveries: Record<string, ClientDelivery>;
  answers: Record<string, string[]>;
  onAnswers: (id: string, values: string[]) => void;
  onDelivery: (id: string, request: string, file: File) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const active =
    cases.length === 1
      ? cases[0]
      : cases.find((item) => item.id === selectedId);

  if (active) {
    const delivery =
      deliveries[active.id]?.request === active.pendingDocument
        ? deliveries[active.id]
        : undefined;
    return (
      <PortalCaseDetail
        key={active.id}
        {...active}
        client={client}
        onBack={cases.length > 1 ? () => setSelectedId(null) : undefined}
        submittedFile={delivery?.file.name ?? ""}
        observation={delivery?.observation}
        answers={answers[active.id]}
        saveAnswers={(values) => onAnswers(active.id, values)}
        submitFile={(file) => {
          if (active.pendingDocument)
            onDelivery(active.id, active.pendingDocument, file);
        }}
      />
    );
  }

  return (
    <section
      className={styles.clientPortal}
      aria-labelledby="client-cases-heading"
    >
      <header className={styles.clientCaseListHeader}>
        <h2 id="client-cases-heading">Mis expedientes</h2>
        <p className={styles.clientMuted}>{client}</p>
      </header>
      <ul className={styles.clientCaseList}>
        {cases.map((item) => {
          const delivery = deliveries[item.id];
          const submitted = Boolean(
            item.pendingDocument && delivery?.request === item.pendingDocument,
          );
          return (
            <li key={item.id}>
              <button type="button" onClick={() => setSelectedId(item.id)}>
                <span className={styles.clientCaseCardTop}>
                  <span className={styles.caseNumber}>{item.folio}</span>
                  <span className={styles.urgencyTag}>
                    {item.stage || "Etapa por definir"}
                  </span>
                </span>
                <strong>{item.title}</strong>
                {item.nextDeadline && (
                  <span className={styles.clientMuted}>
                    {item.nextDeadline}
                  </span>
                )}
                {item.pendingDocument && (
                  <span
                    className={styles.clientCaseCardRequest}
                    data-submitted={submitted}
                  >
                    <span>
                      {submitted
                        ? delivery?.observation
                          ? "Corrección solicitada"
                          : "Entrega simulada"
                        : "Por entregar"}
                    </span>
                    {item.pendingDocument}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PortalCaseDetail({
  folio,
  title,
  client,
  stage,
  nextDeadline,
  pendingDocument,
  latestActivity,
  questionnaire,
  answers,
  saveAnswers,
  onBack,
  submittedFile,
  observation,
  submitFile,
}: PortalCase & {
  client: string;
  onBack?: () => void;
  submittedFile: string;
  observation?: ClientDelivery["observation"];
  submitFile: (file: File) => void;
  answers?: string[];
  saveAnswers: (values: string[]) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showAccess, setShowAccess] = useState(false);
  const summary = [
    "Galeeux · Resumen de ejemplo",
    `Expediente: ${folio}`,
    `Asunto: ${title}`,
    `Cliente: ${client}`,
    `Etapa actual: ${stage || "Por definir"}`,
    `Próximo evento: ${nextDeadline || "Por definir"}`,
    ...(pendingDocument ? [`Documento solicitado: ${pendingDocument}`] : []),
  ].join("\n");

  if (showAccess) {
    return (
      <section
        className={styles.clientAccess}
        aria-labelledby="client-access-heading"
      >
        <div className={styles.clientAccessCopy}>
          <p className={styles.caseNumber}>Galeeux · Vista de demostración</p>
          <h2 id="client-access-heading">Accede a tu expediente</h2>
          <p className={styles.clientMuted}>
            Consulta el avance de tu asunto y entrega los documentos solicitados
            por tu despacho.
          </p>
          <div className={styles.clientAccessIdentity}>
            <strong>{client || "Cuenta de ejemplo"}</strong>
            <span className={styles.caseNumber}>{folio}</span>
          </div>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => setShowAccess(false)}
          >
            Entrar a la demo <span aria-hidden="true">→</span>
          </button>
          <p className={styles.clientMuted}>
            Acceso simulado. No se solicitan credenciales.
          </p>
        </div>
        <div className={styles.clientAccessArtwork} aria-hidden="true">
          <Image
            src="/demo/portal-acceso.webp"
            alt=""
            fill
            sizes="(max-width: 680px) 0px, 400px"
            unoptimized
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className={styles.clientPortal}
      aria-labelledby="client-case-heading"
    >
      <div className={styles.clientPortalTools}>
        {onBack ? (
          <button type="button" className={styles.btnGhost} onClick={onBack}>
            Mis expedientes
          </button>
        ) : (
          <span>Vista de demostración</span>
        )}
        <button
          type="button"
          className={styles.btnGhost}
          onClick={() => setShowAccess(true)}
        >
          Ver pantalla de acceso
        </button>
      </div>
      <header className={styles.clientOverview}>
        <div>
          <p className={styles.caseNumber}>{folio}</p>
          <h2 id="client-case-heading">{title}</h2>
          <p className={styles.clientMuted}>
            Expediente de {client || "cliente por definir"}
          </p>
        </div>
        <dl className={styles.clientStage}>
          <dt>Etapa actual</dt>
          <dd>{stage || "Por definir"}</dd>
        </dl>
      </header>

      <div className={styles.clientPortalFlow}>
        {questionnaire && (
          <details className={styles.clientRequest}>
            <summary>
              {questionnaire.name}
              {answers && " · Contestado"}
            </summary>
            {questionnaire.detail && <p>{questionnaire.detail}</p>}
            <form
              className={styles.portalQuestionnaire}
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                saveAnswers(
                  questionnaire.fields.map((_, index) =>
                    String(form.get(`answer-${index}`) ?? ""),
                  ),
                );
              }}
            >
              {questionnaire.fields.map((field, index) => {
                const name = `answer-${index}`;
                const props = {
                  name,
                  required: field.required,
                  defaultValue: answers?.[index] ?? "",
                  className: styles.formInput,
                };
                if (field.type === "radio")
                  return (
                    <fieldset key={name}>
                      <legend>{field.label}</legend>
                      {field.options.map((option, optionIndex) => (
                        <label key={optionIndex}>
                          <input
                            type="radio"
                            name={name}
                            value={option}
                            required={field.required}
                            defaultChecked={answers?.[index] === option}
                          />{" "}
                          {option}
                        </label>
                      ))}
                    </fieldset>
                  );
                return (
                  <label className={styles.formField} key={name}>
                    {field.label}
                    {field.type === "textarea" ? (
                      <textarea {...props} />
                    ) : field.type === "select" ? (
                      <select {...props}>
                        <option value="">Seleccionar</option>
                        {field.options.map((option, optionIndex) => (
                          <option key={optionIndex}>{option}</option>
                        ))}
                      </select>
                    ) : (
                      <input {...props} type="text" />
                    )}
                  </label>
                );
              })}
              <button type="submit" className={styles.btnSecondary}>
                Guardar respuestas
              </button>
              {answers && <p role="status">Respuestas guardadas en la demo.</p>}
            </form>
          </details>
        )}
        <section
          className={styles.clientRequest}
          aria-labelledby="client-request-heading"
        >
          <h3 id="client-request-heading">Evidencia solicitada</h3>
          {pendingDocument ? (
            <div className={styles.clientRequestRow}>
              <div>
                <p className={styles.clientRequestTitle}>{pendingDocument}</p>
                <p
                  className={styles.clientMuted}
                  id="client-file-status"
                  role="status"
                >
                  {selectedFile
                    ? `Listo para simular el envío: ${selectedFile.name}`
                    : submittedFile
                      ? `Entrega simulada: ${submittedFile}`
                      : "PDF, Word o imagen · Envío simulado en esta demo"}
                </p>
                {observation && (
                  <div className={styles.workflowPanel}>
                    <strong>Corrección solicitada</strong>
                    <blockquote>{observation.excerpt}</blockquote>
                    <p>{observation.note}</p>
                  </div>
                )}
              </div>
              <input
                ref={fileInput}
                type="file"
                hidden
                accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) setSelectedFile(file);
                  event.target.value = "";
                }}
              />
              <div className={styles.clientRequestActions}>
                <button
                  type="button"
                  className={
                    selectedFile ? styles.btnSecondary : styles.btnPrimary
                  }
                  aria-describedby="client-file-status"
                  onClick={() => fileInput.current?.click()}
                >
                  {observation
                    ? "Elegir una nueva versión"
                    : selectedFile || submittedFile
                      ? "Cambiar archivo"
                      : "Seleccionar archivo"}
                </button>
                {selectedFile && (
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    onClick={() => {
                      submitFile(selectedFile);
                      setSelectedFile(null);
                    }}
                  >
                    Simular envío
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p>Tu despacho aún no te ha solicitado documentos.</p>
          )}
        </section>

        <section
          className={styles.clientProgress}
          aria-labelledby="client-progress-heading"
        >
          <header className={styles.clientProgressHeader}>
            <h3 id="client-progress-heading">Seguimiento</h3>
            <a
              className={`${styles.btnGhost} ${styles.clientDownload}`}
              href={`data:text/plain;charset=utf-8,${encodeURIComponent(summary)}`}
              download={`resumen-${folio.replace(/[^a-z0-9-]+/gi, "-")}.txt`}
            >
              Descargar resumen <span aria-hidden="true">↓</span>
            </a>
          </header>
          {(nextDeadline || latestActivity) && (
            <dl className={styles.clientTimeline}>
              {nextDeadline && (
                <div>
                  <dt>Próximo evento</dt>
                  <dd>{nextDeadline}</dd>
                </div>
              )}
              {latestActivity && (
                <div>
                  <dt>
                    Última actuación <span>{latestActivity.fecha}</span>
                  </dt>
                  <dd>{latestActivity.descripcion}</dd>
                </div>
              )}
            </dl>
          )}
        </section>

        <section
          className={styles.clientPackage}
          aria-labelledby="client-package-heading"
        >
          <div>
            <h3 id="client-package-heading">Paquete de ejemplo</h3>
            <p className={styles.clientMuted}>
              ZIP con una constancia y un índice de demostración.
            </p>
          </div>
          <a
            className={`${styles.btnSecondary} ${styles.clientDownload}`}
            href="/demo/paquete-ejemplo.zip"
            download
          >
            Descargar ZIP <span aria-hidden="true">↓</span>
          </a>
        </section>
      </div>
    </section>
  );
}

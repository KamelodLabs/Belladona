"use client";

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import styles from "./overview.module.css";
import { LumaformOrb } from "./lumaform-orb";
import { ChatBuilders } from "./chat-builders";
import { DocumentVersions } from "./document-versions";

export type DriveDocument = {
  file?: File;
  folder?: string;
  name: string;
  type: string;
  versions: { number: string; note: string; date: string }[];
  fragment: string;
  review?: { value: string; fragment: string; dueDate?: string }[];
};

const mercantileDocuments: DriveDocument[] = [
  {
    name: "Escrito de desahogo de vista",
    type: "DOCX",
    versions: [
      {
        number: "2.1",
        note: "Ana Torres rectificó el próximo término.",
        date: "Hoy · 10:12",
      },
      {
        number: "2.0",
        note: "Se extrajeron variables y se vinculó el acuerdo admisorio.",
        date: "Ayer · 18:05",
      },
      {
        number: "1.0",
        note: "Carga inicial del escrito.",
        date: "24 Nov · 11:30",
      },
    ],
    fragment:
      "Se desahoga la vista relacionada con la prueba pericial contable. El término registrado para presentar el escrito es mañana a las 14:00.",
  },
  {
    name: "Acuerdo admisorio de pericial",
    type: "PDF",
    versions: [
      {
        number: "1.0",
        note: "Se agregó el acuerdo al expediente.",
        date: "Hoy · 09:15",
      },
    ],
    fragment:
      "El juzgado admite la prueba pericial contable y da vista a las partes para que manifiesten lo que a su derecho corresponda.",
  },
  {
    name: "Pliego de posiciones",
    type: "DOCX",
    versions: [
      {
        number: "1.3",
        note: "Se incorporó el pliego presentado.",
        date: "28 Nov",
      },
      { number: "1.0", note: "Se agregó el borrador inicial.", date: "24 Nov" },
    ],
    fragment:
      "El pliego reúne las posiciones relativas al contrato de obra y al cumplimiento de las obligaciones de las partes.",
  },
  {
    name: "Anexo de estados financieros",
    type: "PDF",
    versions: [
      {
        number: "1.0",
        note: "Se agregó el anexo de referencia.",
        date: "24 Nov",
      },
    ],
    fragment:
      "El anexo sirve de referencia para la pericial contable. Queda pendiente recibir los estados financieros dictaminados del cliente.",
  },
  ...[
    [
      "Contrato de suministro",
      "30 de junio de 2027",
      "Automática por un año",
      "Firmado por ambas partes",
      "2027-06-30",
    ],
    [
      "Convenio de mantenimiento",
      "31 de diciembre de 2027",
      "Por acuerdo escrito",
      "Falta firma del proveedor",
      "2027-12-31",
    ],
  ].map(([name, expiry, renewal, signature, dueDate]) => ({
    name,
    type: "DOCX",
    versions: [{ number: "1.0", note: "Contrato de ejemplo", date: "1 Dic" }],
    fragment: "Contrato de ejemplo para revisión documental.",
    review: [
      {
        value: expiry,
        fragment: `Vigencia. El contrato vence el ${expiry}.`,
        dueDate,
      },
      { value: renewal, fragment: `Renovación. ${renewal}.` },
      { value: signature, fragment: `Firma. ${signature}.` },
    ],
  })),
];

export type DriveMode = "chat" | "DOCX" | "PDF" | "todos";

type DriveProps = {
  savedFiles: { file: File; folder: string }[];
  saveFiles: (files: { file: File; folder: string }[]) => void;
  folders: string[];
  createFolder: (name: string) => void;
  openDocument: (
    document: DriveDocument,
    index: number,
    reviewSource?: number,
  ) => void;
  createClauseTask: (
    document: DriveDocument,
    index: number,
    reviewSource: number,
    date: string,
    title: string,
  ) => void;
  caseId: string;
  cases: { id: string; numeroExpediente: string; titulo: string }[];
  selectCase: (id: string, documentIndex?: number) => void;
  documentIndex: number;
  mode: DriveMode;
  threads: DriveThread[];
  setThreads: Dispatch<SetStateAction<DriveThread[]>>;
  folio: string;
  title: string;
  term: string;
  latestActivity: string;
  hasDocumentSamples: boolean;
};

type Exchange = {
  question: string;
  text: string;
  source?: string;
  view?: "fragmento" | "versiones";
  citation?: ClauseCitation;
};

type ClauseCitation = {
  documentIndex: number;
  paragraph: number;
  source: string;
};

function normalizeQuestion(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export type DriveThread = {
  caseId: string;
  documentIndex: number;
  exchanges: Exchange[];
};

export function Drive({
  savedFiles,
  saveFiles,
  folders,
  createFolder,
  openDocument,
  createClauseTask,
  caseId,
  cases,
  selectCase,
  documentIndex,
  mode,
  threads,
  setThreads,
  folio,
  title,
  term,
  latestActivity,
  hasDocumentSamples,
}: DriveProps) {
  const [draft, setDraft] = useState("");
  const [activeCitation, setActiveCitation] = useState<ClauseCitation | null>(
    null,
  );
  const [fileStatus, setFileStatus] = useState("");
  const [chatAttachmentStatus, setChatAttachmentStatus] = useState("");
  const [inCase, setInCase] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewSelection, setReviewSelection] = useState<number[]>([]);
  const [taskSource, setTaskSource] = useState<number | null>(null);
  const [taskStatus, setTaskStatus] = useState("");
  const [folder, setFolder] = useState("");
  const [folderName, setFolderName] = useState("");
  const [showFolderForm, setShowFolderForm] = useState(false);
  const chatLog = useRef<HTMLDivElement>(null);
  const samples = hasDocumentSamples
    ? mercantileDocuments
    : [
        {
          name: "Ficha del expediente",
          type: "FICHA",
          versions: [
            {
              number: "1.0",
              note: "Registro inicial de la ficha del mock.",
              date: "Versión inicial",
            },
          ],
          fragment: `${title}. Última actuación: ${latestActivity}.`,
        },
      ];
  const documents: DriveDocument[] = [
    ...samples,
    ...savedFiles.map(({ file, folder }) => ({
      file,
      folder,
      name: file.name,
      type: /\.pdf$/i.test(file.name) ? "PDF" : "DOCX",
      versions: [
        {
          number: "1.0",
          note: "Archivo agregado al mock.",
          date: "Carga local",
        },
      ],
      fragment:
        "Archivo disponible para descargar. El asistente del mock usa los textos de ejemplo.",
    })),
  ];
  const document = documents[documentIndex] ?? documents[0];
  const citedDocument = activeCitation
    ? documents[activeCitation.documentIndex]
    : undefined;
  const citedHeading = useRef<HTMLHeadingElement>(null);
  const citationTrigger = useRef<HTMLButtonElement>(null);
  const taskDocument = taskSource === null ? undefined : documents[taskSource];
  const taskDate = taskDocument?.review?.[0]?.dueDate;
  const version = document.versions[0];

  const answers = {
    contenido: {
      text: document.fragment,
      source: document.name,
      view: "fragmento",
    },
    cambio: {
      text: version.note,
      source: `${document.name} · v${version.number}`,
      view: "versiones",
    },
    termino: {
      text: term || "El expediente aún no tiene un término registrado.",
      source: `Ficha del expediente · ${folio}`,
      view: null,
    },
  } as const;
  const thread = threads.find(
    (item) => item.caseId === caseId && item.documentIndex === documentIndex,
  );
  const conversation = thread?.exchanges ?? [];

  useEffect(() => {
    if (conversation.length && chatLog.current) {
      chatLog.current.scrollTop = chatLog.current.scrollHeight;
    }
  }, [conversation.length, documentIndex, mode]);

  useEffect(() => {
    if (activeCitation) citedHeading.current?.focus();
  }, [activeCitation]);

  function sendQuestion(value: string) {
    const question = value.trim();
    if (!question) return;
    const normalized = normalizeQuestion(question);
    const requestedTopic = /cambio|version|rectific/.test(normalized)
      ? "cambio"
      : /termino|plazo|vence|vencim/.test(normalized)
        ? "termino"
        : /contiene|resum|trata|contenido/.test(normalized)
          ? "contenido"
          : undefined;
    const answer = requestedTopic ? answers[requestedTopic] : undefined;
    const namedIndex = documents.findIndex(
      (item) =>
        item.review &&
        normalizeQuestion(item.name)
          .split(" ")
          .slice(-1)
          .some((word) => normalized.includes(word)),
    );
    const clauseDocumentIndex = namedIndex >= 0 ? namedIndex : documentIndex;
    const paragraph = /renov|prorrog/.test(normalized)
      ? 1
      : /\bfirm|suscri/.test(normalized)
        ? 2
        : requestedTopic === "termino"
          ? 0
          : undefined;
    const clauseDocument = documents[clauseDocumentIndex];
    const clause =
      paragraph === undefined ? undefined : clauseDocument?.review?.[paragraph];
    const citation =
      clause && paragraph !== undefined
        ? {
            documentIndex: clauseDocumentIndex,
            paragraph,
            source: `${clauseDocument.name} · ${["Vigencia", "Renovación", "Firma"][paragraph]}`,
          }
        : undefined;
    const needsDocument =
      !clause &&
      paragraph !== undefined &&
      /contrato|convenio|renov|prorrog|\bfirm/.test(normalized);
    const exchange: Exchange = {
      question,
      text:
        clause?.fragment ??
        (needsDocument
          ? "¿De qué documento quieres consultar la cláusula? Puedes preguntar por el Contrato de suministro o el Convenio de mantenimiento del expediente de ejemplo."
          : answer?.text) ??
        "En esta demo puedo consultar la vigencia, renovación y firma de los contratos de ejemplo, además del próximo término del expediente.",
      source: citation?.source ?? (needsDocument ? undefined : answer?.source),
      view: citation || needsDocument ? undefined : (answer?.view ?? undefined),
      citation,
    };
    setThreads((previous) => {
      const current = previous.find(
        (item) =>
          item.caseId === caseId && item.documentIndex === documentIndex,
      );
      if (!current) {
        return [
          ...previous,
          {
            caseId,
            documentIndex,
            exchanges: [exchange],
          },
        ];
      }
      return previous.map((item) =>
        item === current
          ? { ...item, exchanges: [...item.exchanges, exchange] }
          : item,
      );
    });
    setDraft("");
  }

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendQuestion(draft);
  }

  const files = (
    <section
      id="drive-files"
      className={styles.dmsTree}
      aria-label="Biblioteca de archivos"
    >
      <div className={styles.dmsFolder}>
        <div className={styles.libraryHeading}>
          <nav
            className={styles.libraryPath}
            aria-label="Ubicación en Archivos"
          >
            <button
              type="button"
              onClick={() => {
                setInCase(false);
                setFolder("");
                setShowFolderForm(false);
              }}
            >
              Archivos
            </button>
            {inCase && (
              <button type="button" onClick={() => setFolder("")}>
                {title}
              </button>
            )}
            {inCase && folder && <span aria-current="page">{folder}</span>}
          </nav>
          {inCase && (
            <button
              type="button"
              className={styles.btnGhost}
              aria-expanded={showFolderForm}
              onClick={() => setShowFolderForm(!showFolderForm)}
            >
              + Nueva carpeta
            </button>
          )}
        </div>
        {showFolderForm && (
          <form
            className={styles.folderActions}
            onSubmit={(event) => {
              event.preventDefault();
              const name = folderName.trim();
              if (!name || folders.includes(name)) return;
              createFolder(name);
              setFolder(name);
              setFolderName("");
              setShowFolderForm(false);
            }}
          >
            <input
              className={styles.formInput}
              aria-label="Nombre de carpeta"
              value={folderName}
              onChange={(event) => setFolderName(event.target.value)}
            />
            <button
              type="submit"
              className={styles.btnSecondary}
              disabled={
                !folderName.trim() || folders.includes(folderName.trim())
              }
            >
              Crear
            </button>
          </form>
        )}
        {inCase && (
          <label className={styles.driveUpload}>
            <span aria-hidden="true">＋</span> Agregar archivos
            <input
              type="file"
              accept=".pdf,.docx"
              aria-label="Agregar archivos PDF o DOCX"
              multiple
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                const accepted = files.filter((file) =>
                  /\.(pdf|docx)$/i.test(file.name),
                );
                if (accepted.length)
                  saveFiles(accepted.map((file) => ({ file, folder })));
                setFileStatus(
                  accepted.length === files.length
                    ? `Archivos agregados: ${accepted.length}`
                    : `Archivos agregados: ${accepted.length}. Solo se admiten PDF y DOCX.`,
                );
                event.currentTarget.value = "";
              }}
            />
          </label>
        )}
        {inCase && fileStatus && <span role="status">{fileStatus}</span>}
      </div>
      {!inCase && (
        <div className={styles.librarySection}>
          <h2>Carpetas de expedientes</h2>
          <ul className={styles.folderGrid}>
            {cases.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={styles.folderTile}
                  onClick={() => {
                    selectCase(item.id);
                    setFolder("");
                    setFileStatus("");
                    setInCase(true);
                  }}
                >
                  <FolderGlyph />
                  <span>
                    <strong>{item.titulo}</strong>
                    <small>{item.numeroExpediente}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {inCase && !folder && folders.length > 0 && (
        <div className={styles.librarySection}>
          <h2>Carpetas</h2>
          <ul className={styles.folderGrid}>
            {folders.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  className={styles.folderTile}
                  onClick={() => setFolder(name)}
                >
                  <FolderGlyph /> <strong>{name}</strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {inCase && (
        <div className={styles.librarySection}>
          <div className={styles.libraryHeading}>
            <h2>Archivos</h2>
            <button
              className={styles.btnSecondary}
              type="button"
              aria-expanded={reviewOpen}
              onClick={() => {
                setReviewOpen(!reviewOpen);
                setReviewSelection([]);
                setTaskSource(null);
                setTaskStatus("");
              }}
            >
              {reviewOpen ? "Cerrar revisión" : "Revisar documentos"}
            </button>
          </div>
          <details className={styles.workflowDisclosure}>
            <summary>Comparar versiones</summary>
            <DocumentVersions />
          </details>
          {reviewOpen && (
            <div className={styles.documentReview}>
              <p>
                Selecciona los archivos que quieras comparar. Los datos de
                ejemplo enlazan a su cláusula.
              </p>
              <table>
                <caption>Revisión documental</caption>
                <thead>
                  <tr>
                    <th scope="col">Documento</th>
                    <th scope="col">Vencimiento</th>
                    <th scope="col">Renovación</th>
                    <th scope="col">Firma</th>
                  </tr>
                </thead>
                <tbody>
                  {reviewSelection.map((index) => {
                    const item = documents[index];
                    if (!item || (item.folder ?? "") !== folder) return null;
                    return (
                      <tr key={index}>
                        <th scope="row">{item.name}</th>
                        {[0, 1, 2].map((column) => {
                          const source = item.review?.[column];
                          return (
                            <td key={column}>
                              {source ? (
                                <>
                                  <button
                                    className={styles.btnGhost}
                                    type="button"
                                    aria-label={`Ver fuente: ${source.value}`}
                                    title={source.fragment}
                                    onClick={() =>
                                      openDocument(item, index, column)
                                    }
                                  >
                                    {source.value}
                                  </button>
                                  {source.dueDate && (
                                    <button
                                      className={styles.btnSecondary}
                                      type="button"
                                      onClick={() => {
                                        setTaskStatus("");
                                        setTaskSource(index);
                                      }}
                                    >
                                      Crear tarea
                                    </button>
                                  )}
                                </>
                              ) : (
                                "Sin verificar"
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {taskSource !== null &&
                taskDocument &&
                taskDate &&
                (taskDocument.folder ?? "") === folder && (
                  <form
                    key={taskSource}
                    className={styles.workflowPanel}
                    onSubmit={(event) => {
                      event.preventDefault();
                      const fields = new FormData(event.currentTarget);
                      const title = String(fields.get("title") ?? "").trim();
                      const date = String(fields.get("date") ?? "");
                      if (!title || !date) return;
                      createClauseTask(
                        taskDocument,
                        taskSource,
                        0,
                        date,
                        title,
                      );
                      setTaskSource(null);
                      setTaskStatus("Tarea creada en Agenda.");
                    }}
                  >
                    <p>
                      {folio} · {taskDocument.name}
                    </p>
                    <button
                      type="button"
                      className={styles.btnGhost}
                      onClick={() => openDocument(taskDocument, taskSource, 0)}
                    >
                      Ver cláusula de vencimiento
                    </button>
                    <div className={styles.workflowGrid}>
                      <label className={styles.formField}>
                        Tarea
                        <input
                          className={styles.formInput}
                          name="title"
                          defaultValue={`Vencimiento · ${taskDocument.name}`}
                          required
                        />
                      </label>
                      <label className={styles.formField}>
                        Fecha
                        <input
                          className={styles.formInput}
                          name="date"
                          type="date"
                          defaultValue={taskDate}
                          required
                        />
                      </label>
                    </div>
                    <div className={styles.folderActions}>
                      <button type="submit" className={styles.btnPrimary}>
                        Guardar tarea
                      </button>
                      <button
                        type="button"
                        className={styles.btnGhost}
                        onClick={() => setTaskSource(null)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              {taskStatus && <p role="status">{taskStatus}</p>}
            </div>
          )}
          <ul className={styles.libraryFiles} aria-label="Documentos">
            {!documents.some((item) => (item.folder ?? "") === folder) && (
              <li>Esta carpeta está vacía.</li>
            )}
            {documents.map(
              (item, index) =>
                (item.folder ?? "") === folder && (
                  <li key={index}>
                    {reviewOpen && (
                      <label className={styles.documentReviewChoice}>
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${item.name} para revisión`}
                          checked={reviewSelection.includes(index)}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setReviewSelection((previous) =>
                              checked
                                ? [...previous, index]
                                : previous.filter((value) => value !== index),
                            );
                          }}
                        />{" "}
                        Incluir en revisión
                      </label>
                    )}
                    <button
                      type="button"
                      className={styles.libraryFile}
                      onClick={() => openDocument(item, index)}
                    >
                      <span className={styles.dmsFileType}>{item.type}</span>
                      <span className={styles.dmsFileName}>
                        {item.name}
                        <small>v{item.versions[0].number}</small>
                      </span>
                      <span
                        className={styles.libraryExcerpt}
                        aria-hidden="true"
                      >
                        {item.fragment}
                      </span>
                    </button>
                  </li>
                ),
            )}
          </ul>
        </div>
      )}
    </section>
  );

  const chat = (
    <section
      key="chat"
      id="drive-chat"
      className={styles.driveChat}
      aria-label="Chat de IA"
      data-empty={conversation.length === 0}
    >
      <div
        className={styles.chatLog}
        ref={chatLog}
        role="log"
        aria-label="Conversación con el asistente"
      >
        {!conversation.length && (
          <div className={styles.chatIntro}>
            <LumaformOrb />
            <p>¿En qué te ayudo con el expediente?</p>
            <ChatBuilders />
          </div>
        )}
        {conversation.map((exchange, index) => (
          <div className={styles.chatExchange} key={index}>
            <div className={styles.chatUser}>
              <strong>Tú</strong>
              <p>{exchange.question}</p>
            </div>
            <div className={styles.chatReply}>
              <strong>Asistente</strong>
              <p>{exchange.text}</p>
              {exchange.source && (
                <div className={styles.driveSource}>
                  <span>Fuente</span>
                  {exchange.citation ? (
                    <button
                      type="button"
                      className={styles.btnGhost}
                      onClick={(event) => {
                        citationTrigger.current = event.currentTarget;
                        setActiveCitation(exchange.citation ?? null);
                      }}
                    >
                      {exchange.source}
                    </button>
                  ) : exchange.view ? (
                    <button
                      type="button"
                      className={styles.btnGhost}
                      onClick={() => openDocument(document, documentIndex)}
                    >
                      {exchange.source}
                    </button>
                  ) : (
                    <span>{exchange.source}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <form className={styles.chatComposer} onSubmit={submitQuestion}>
        <label className={styles.chatAttachment} title="Adjuntar PDF o DOCX">
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m9 13 6-6a2.1 2.1 0 0 1 3 3l-8 8a4 4 0 0 1-5.7-5.7l8-8" />
          </svg>
          <input
            type="file"
            aria-label="Adjuntar PDF o DOCX al expediente desde el chat"
            accept=".pdf,.docx"
            multiple
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              const accepted = files.filter((file) =>
                /\.(pdf|docx)$/i.test(file.name),
              );
              if (accepted.length)
                saveFiles(accepted.map((file) => ({ file, folder: "" })));
              if (files.length) {
                const added =
                  accepted.length > 0
                    ? `En Archivos: ${accepted.map((file) => file.name).join(", ")}.`
                    : "";
                const rejected =
                  accepted.length < files.length
                    ? "Solo se admiten PDF y DOCX."
                    : "";
                setChatAttachmentStatus(
                  [added, rejected].filter(Boolean).join(" "),
                );
              }
              event.currentTarget.value = "";
            }}
          />
        </label>
        <input
          className={styles.formInput}
          aria-label="Mensaje para el asistente"
          placeholder="Escribe un mensaje…"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          type="submit"
          className={styles.btnPrimary}
          aria-label="Enviar mensaje"
          disabled={!draft.trim()}
        >
          <span aria-hidden="true">↑</span>
        </button>
        {chatAttachmentStatus && (
          <span className={styles.chatAttachmentStatus} role="status">
            {chatAttachmentStatus}
          </span>
        )}
      </form>
    </section>
  );

  if (mode === "chat") {
    return (
      <div
        className={styles.driveAssistant}
        data-citation-open={Boolean(citedDocument)}
      >
        {chat}
        {activeCitation && citedDocument && (
          <aside
            className={styles.chatCitationPane}
            aria-labelledby="chat-citation-title"
          >
            <header>
              <h2 id="chat-citation-title" ref={citedHeading} tabIndex={-1}>
                {citedDocument.name}
              </h2>
              <button
                type="button"
                className={styles.btnGhost}
                aria-label="Cerrar documento citado"
                onClick={() => {
                  setActiveCitation(null);
                  citationTrigger.current?.focus();
                }}
              >
                ×
              </button>
            </header>
            <article
              className={styles.docSheet}
              aria-label="Fragmentos del documento"
            >
              {citedDocument.review?.map(({ fragment }, index) => (
                <p
                  key={fragment}
                  data-review-active={index === activeCitation.paragraph}
                >
                  {fragment}
                </p>
              ))}
            </article>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() =>
                openDocument(
                  citedDocument,
                  activeCitation.documentIndex,
                  activeCitation.paragraph,
                )
              }
            >
              Abrir en el editor
            </button>
          </aside>
        )}
      </div>
    );
  }

  return <div className={styles.driveLibrary}>{files}</div>;
}

function FolderGlyph() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 6h6l2 2h10v11H3z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

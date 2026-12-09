"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Agenda, type AgendaEvent } from "./agenda";
import { ClientPortal, type ClientDelivery } from "./client-portal";
import { ChatNotch } from "./chat-notch";
import { DocumentVersions } from "./document-versions";
import { DeliveryReview } from "./delivery-review";
import { readBuilders, type SavedBuilder } from "./chat-builders";
import { Drive, type DriveDocument, type DriveThread } from "./drive";
import styles from "./overview.module.css";

const escapeText = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const exampleTemplate: SavedBuilder = {
  id: "demo-escrito",
  name: "Escrito inicial",
  detail:
    "## Hechos\nComparece {{cliente}}, con RFC {{rfc}}, en el expediente {{folio}}.\n{{respuesta: Describe brevemente el asunto}}\n## Pruebas\nSe acompañan los documentos del expediente.\n## Peticiones\nSe solicita que se tenga por presentado este escrito.",
  fields: [],
};
const exampleQuestionnaire: SavedBuilder = {
  id: "demo-ingreso",
  name: "Datos iniciales del asunto",
  detail: "",
  fields: [
    {
      label: "Describe brevemente el asunto",
      type: "textarea",
      required: true,
      options: [],
    },
  ],
};

function draftFromTemplate(
  template: SavedBuilder,
  item: CaseFile,
  answers?: string[],
) {
  const data = {
    cliente: item.cliente,
    rfc: item.rfc,
    folio: item.numeroExpediente,
    asunto: item.titulo,
  };
  const values = new Map(
    template.fields.map((field) => [field.label.trim().toLowerCase(), ""]),
  );
  item.questionnaire?.fields.forEach((field, index) =>
    values.set(
      field.label.trim().toLowerCase(),
      answers?.[index]?.trim() ?? "",
    ),
  );
  const missing = new Set<string>();
  const html = template.detail
    .split(/\r?\n/)
    .map((line) => {
      const heading = /^(#{1,3})\s+(.+)$/.exec(line);
      const content = escapeText(
        (heading?.[2] ?? line).replace(
          /\{\{\s*([^{}]+?)\s*\}\}/g,
          (_, token: string) => {
            const label = token.replace(/^respuesta:\s*/i, "").trim();
            const key = label.toLowerCase();
            const value = Object.hasOwn(data, key)
              ? data[key as keyof typeof data]
              : values.get(key);
            if (value?.trim()) return value;
            missing.add(label);
            return `[Pendiente: ${label}]`;
          },
        ),
      ).replace(/\n/g, "<br>");
      const tag = heading ? `h${heading[1].length}` : "p";
      return `<${tag}>${content || "<br>"}</${tag}>`;
    })
    .join("");
  return { html, missing: [...missing] };
}

function caseTemplate(document?: DriveDocument) {
  const field = (name: string, highlight = false) =>
    `<span data-case-field="${name}" contenteditable="false"${highlight ? ` class="${styles.docVarHighlight}"` : ""}></span>`;
  const text = escapeText;
  const header = `<div class="${styles.docHeaderLine}">
    <span>EXPEDIENTE: ${field("folio")}</span>
    <span>MATERIA: ${field("materia")}</span>
  </div>`;
  if (document) {
    return `
      ${header}
      <h2 class="${styles.docHeading}">${text(document.name)}</h2>
      <p>Asunto: ${field("asunto", true)}</p>
      <p>Cliente: ${field("cliente", true)}</p>
      <p>Etapa: ${field("etapa", true)}</p>
      ${
        document.review
          ? document.review
              .map(
                ({ fragment }, index) =>
                  `<p data-review-source="${index}">${text(fragment)}</p>`,
              )
              .join("")
          : `<p>${document.file ? "<br>" : text(document.fragment)}</p>`
      }
    `;
  }

  return `
    ${header}
    <h2 class="${styles.docHeading}">${field("asunto")}</h2>
    <p class="${styles.docAddressee}"><strong>C. JUEZ DE ${field("juzgado")}<br>PRESENTE.</strong></p>
    <p>En los autos del expediente ${field("folio", true)}, promovido por ${field("cliente", true)} en contra de ${field("contraparte", true)}, actualmente en etapa de ${field("etapa", true)}, comparezco respetuosamente para exponer:</p>
    <p>Que en atención a la última actuación (${field("actuacion", true)}) y considerando el próximo término fijado para ${field("termino", true)}, se solicita se tenga por presentado este escrito en tiempo y forma.</p>
    ${DEFAULT_DRAFT.split("\n")
      .map((paragraph) => `<p>${paragraph}</p>`)
      .join("")}
  `;
}

type CaseStatus = "critico" | "audiencia" | "en_curso";
type InspectorTab = "resumen" | "actuaciones" | "terminos" | "horas";
type NavSection = "hoy" | "expedientes" | "drive" | "terminos" | "portal";

const DEFAULT_DRAFT =
  "PRIMERO. Se me tenga por presentado desahogando en tiempo y forma la vista ordenada en autos.\nSEGUNDO. Acordar de conformidad lo solicitado por ser procedente conforme a derecho.";
const DRAFT_TOOLS = [
  ["undo", "Deshacer", "↶"],
  ["redo", "Rehacer", "↷"],
  ["bold", "Negrita", "B"],
  ["italic", "Cursiva", "I"],
  ["underline", "Subrayado", "U"],
  ["strikeThrough", "Tachado", "S"],
  ["hiliteColor", "Resaltar", "◇"],
  ["subscript", "Subíndice", "x₂"],
  ["superscript", "Superíndice", "x²"],
  ["formatBlock", "Título 1", "H₁", "h1"],
  ["formatBlock", "Título 2", "H₂", "h2"],
  ["formatBlock", "Título 3", "H₃", "h3"],
  ["insertUnorderedList", "Lista con viñetas", "≡"],
  ["insertOrderedList", "Lista numerada", "1≡"],
  ["formatBlock", "Cita", "❞", "blockquote"],
  ["justifyLeft", "Alinear a la izquierda", "⇤"],
  ["justifyCenter", "Centrar", "↔"],
  ["justifyRight", "Alinear a la derecha", "⇥"],
  ["justifyFull", "Justificar", "☰"],
  [
    "insertHTML",
    "Insertar tabla",
    "▦",
    "<table><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table><p><br></p>",
  ],
] as const;

const DRAFT_TOOL_GROUPS = [
  ["Historial", DRAFT_TOOLS.slice(0, 2)],
  ["Carácter", DRAFT_TOOLS.slice(2, 9)],
  ["Encabezados", DRAFT_TOOLS.slice(9, 12)],
  ["Listas y citas", DRAFT_TOOLS.slice(12, 15)],
  ["Alineación", DRAFT_TOOLS.slice(15, 19)],
  ["Insertar", DRAFT_TOOLS.slice(19)],
] as const;

const DRAFT_ICON_PATHS: Partial<
  Record<(typeof DRAFT_TOOLS)[number][0], string>
> = {
  undo: "M9 6 5 10l4 4M5 10h9a5 5 0 0 1 5 5v2",
  redo: "m15 6 4 4-4 4m4-4h-9a5 5 0 0 0-5 5v2",
  hiliteColor: "m14 4 6 6-7 7-6-6zm-7 7-3 6h5m-5 3h16",
  insertUnorderedList: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  insertOrderedList:
    "M9 6h11M9 12h11M9 18h11M3 5h2v4m-2 3a1.5 1.5 0 0 1 3 0c0 1-3 3-3 4h3",
  justifyLeft: "M4 5h16M4 10h11M4 15h16M4 20h11",
  justifyCenter: "M4 5h16M7 10h10M4 15h16M7 20h10",
  justifyRight: "M4 5h16M9 10h11M4 15h16M9 20h11",
  justifyFull: "M4 5h16M4 10h16M4 15h16M4 20h16",
  insertHTML: "M4 4h16v16H4zM4 12h16M12 4v16",
};

const FONT_SIZES = [8, 10, 12, 14, 18, 24, 36];
const DEFAULT_HIGHLIGHT = "#fff19c";

function parseEditorColor(value: string) {
  if (/^#[\da-f]{6}$/i.test(value)) return value;
  const rgb = value.match(/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/);
  return rgb
    ? `#${rgb
        .slice(1)
        .map((channel) => Number(channel).toString(16).padStart(2, "0"))
        .join("")}`
    : "";
}

function selectedHighlight(range: Range, editor: HTMLElement) {
  let node = range.startContainer;
  if (!range.collapsed) {
    const text = document.createTreeWalker(
      range.commonAncestorContainer,
      NodeFilter.SHOW_TEXT,
    );
    let candidate =
      text.currentNode.nodeType === Node.TEXT_NODE
        ? text.currentNode
        : text.nextNode();
    while (candidate) {
      if (
        range.intersectsNode(candidate) &&
        !(
          candidate === range.startContainer &&
          range.startOffset === candidate.textContent?.length
        ) &&
        !(candidate === range.endContainer && range.endOffset === 0)
      ) {
        node = candidate;
        break;
      }
      candidate = text.nextNode();
    }
  }
  let element = node instanceof HTMLElement ? node : node.parentElement;
  while (element && element !== editor) {
    const color = element.style.backgroundColor;
    if (color) return parseEditorColor(color);
    element = element.parentElement;
  }
  return "";
}

function CaseDraft({
  item,
  sourceDocument,
  initialHTML,
  reviewSource,
  save,
}: {
  item: CaseFile;
  sourceDocument?: DriveDocument;
  initialHTML?: string;
  reviewSource?: number;
  save: (html: string) => void;
}) {
  const editor = useRef<HTMLDivElement>(null);
  const [headings, setHeadings] = useState<string[]>([]);
  useEffect(() => {
    const sheet = editor.current;
    if (!sheet) return;
    const update = () => {
      const next = Array.from(
        sheet.querySelectorAll("h1, h2, h3"),
        (heading) => heading.textContent?.trim() ?? "",
      );
      setHeadings((previous) =>
        previous.length === next.length &&
        previous.every((value, index) => value === next[index])
          ? previous
          : next,
      );
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(sheet, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (reviewSource === undefined) return;
    const target = editor.current?.querySelector<HTMLElement>(
      `[data-review-source="${reviewSource}"]`,
    );
    if (!target) return;
    target.dataset.reviewActive = "true";
    target.scrollIntoView({ block: "center" });
    return () => {
      delete target.dataset.reviewActive;
    };
  }, [reviewSource]);
  const savedRange = useRef<Range | null>(null);
  const [format, setFormat] = useState({
    buttons: [] as string[],
    paragraph: "",
    font: "",
    size: "",
    textColor: "#202124",
    highlight: "",
  });
  const [initialContent] = useState(() => ({
    __html: initialHTML ?? caseTemplate(sourceDocument),
  }));

  useLayoutEffect(() => {
    const values: Record<string, string> = {
      folio: item.numeroExpediente,
      materia: item.materia.toUpperCase(),
      asunto: item.titulo,
      juzgado: item.juzgado.toUpperCase(),
      cliente: item.cliente,
      contraparte: item.contraparte,
      etapa: item.etapaProcesal,
      actuacion: item.ultimaActuacion,
      termino: item.proximoTermino,
    };
    editor.current
      ?.querySelectorAll<HTMLElement>("[data-case-field]")
      .forEach((field) => {
        const value = values[field.dataset.caseField ?? ""];
        if (value !== undefined && field.textContent !== value)
          field.textContent = value;
      });
  }, [item]);

  function readSelection() {
    const selection = document.getSelection();
    if (!selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    const field = editor.current;
    if (!field?.contains(range.commonAncestorContainer)) return;
    savedRange.current = range.cloneRange();
    setFormat({
      buttons: DRAFT_TOOLS.filter(([command]) =>
        document.queryCommandState(command),
      ).map(([command]) => command),
      paragraph: String(document.queryCommandValue("formatBlock")),
      font: String(document.queryCommandValue("fontName")).replaceAll('"', ""),
      size: String(document.queryCommandValue("fontSize")),
      textColor:
        parseEditorColor(String(document.queryCommandValue("foreColor"))) ||
        "#202124",
      highlight: selectedHighlight(range, field),
    });
  }

  useEffect(() => {
    document.addEventListener("selectionchange", readSelection);
    return () => document.removeEventListener("selectionchange", readSelection);
  }, []);

  function applyFormat(command: string, value?: string) {
    const field = editor.current;
    if (!field) return;
    const range = savedRange.current;
    field.focus({ preventScroll: true });
    if (range && field.contains(range.commonAncestorContainer)) {
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    document.execCommand(command, false, value);
    save(field.innerHTML);
    readSelection();
  }

  return (
    <>
      <div
        className={styles.draftTools}
        role="group"
        aria-label="Formato del escrito"
      >
        {DRAFT_TOOL_GROUPS.map(([group, tools]) => (
          <div
            className={styles.draftToolGroup}
            key={group}
            role="group"
            aria-label={group}
          >
            {tools.map(([command, label, icon, value]) => {
              const pressed =
                command === "formatBlock"
                  ? format.paragraph === value
                  : command === "hiliteColor"
                    ? Boolean(format.highlight)
                    : ["undo", "redo", "insertHTML"].includes(command)
                      ? undefined
                      : format.buttons.includes(command);
              const name =
                command === "hiliteColor" && pressed
                  ? "Quitar resaltado"
                  : label;
              const path = DRAFT_ICON_PATHS[command];
              return (
                <button
                  key={label}
                  type="button"
                  data-command={command}
                  aria-label={name}
                  title={name}
                  aria-pressed={pressed}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() =>
                    applyFormat(
                      command,
                      command === "hiliteColor"
                        ? pressed
                          ? "transparent"
                          : DEFAULT_HIGHLIGHT
                        : command === "formatBlock" && pressed
                          ? "p"
                          : value,
                    )
                  }
                >
                  {path ? (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={path} />
                    </svg>
                  ) : (
                    icon
                  )}
                </button>
              );
            })}
          </div>
        ))}
        <details
          className={styles.draftMore}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !event.currentTarget.open) return;
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }}
        >
          <summary
            aria-label="Más opciones de formato"
            title="Más opciones de formato"
          >
            ···
          </summary>
          <div className={styles.draftOptions}>
            <div className={styles.draftTypography}>
              <label>
                Estilo
                <select
                  aria-label="Estilo de párrafo"
                  value={format.paragraph}
                  onChange={(event) =>
                    applyFormat("formatBlock", event.target.value)
                  }
                >
                  <option value="" disabled>
                    Estilo
                  </option>
                  <option value="p">Texto normal</option>
                  <option value="h1">Título</option>
                  <option value="h2">Subtítulo</option>
                  <option value="h3">Título 3</option>
                  <option value="blockquote">Cita</option>
                </select>
              </label>
              <label>
                Fuente
                <select
                  aria-label="Fuente"
                  value={format.font}
                  onChange={(event) =>
                    applyFormat("fontName", event.target.value)
                  }
                >
                  <option value="" disabled>
                    Fuente
                  </option>
                  <option value="Arial">Arial</option>
                  <option value="Georgia">Georgia</option>
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Courier New">Courier New</option>
                </select>
              </label>
              <label>
                Tamaño
                <select
                  aria-label="Tamaño del texto en puntos"
                  value={format.size}
                  onChange={(event) =>
                    applyFormat("fontSize", event.target.value)
                  }
                >
                  <option value="" disabled>
                    pt
                  </option>
                  {FONT_SIZES.map((size, index) => (
                    <option key={size} value={index + 1}>
                      {size} pt
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className={styles.draftColors}>
              <label>
                <input
                  aria-label="Color del texto"
                  type="color"
                  value={format.textColor}
                  onChange={(event) =>
                    applyFormat("foreColor", event.target.value)
                  }
                />{" "}
                Texto
              </label>
              <label>
                <input
                  aria-label="Color de resaltado"
                  type="color"
                  value={format.highlight || DEFAULT_HIGHLIGHT}
                  onChange={(event) =>
                    applyFormat("hiliteColor", event.target.value)
                  }
                />{" "}
                Resaltado
              </label>
            </div>
            <div className={styles.draftActions}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyFormat("outdent")}
              >
                Reducir sangría
              </button>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyFormat("indent")}
              >
                Aumentar sangría
              </button>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyFormat("removeFormat")}
              >
                Quitar formato
              </button>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() =>
                  applyFormat(
                    "insertText",
                    new Intl.DateTimeFormat("es-MX", {
                      dateStyle: "long",
                    }).format(new Date()),
                  )
                }
              >
                Insertar fecha
              </button>
            </div>
            <details className={styles.draftLinkOptions}>
              <summary>Insertar enlace</summary>
              <form
                className={styles.draftLinkForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  const href = String(data.get("href")).trim();
                  if (!/^https?:\/\//i.test(href)) return;
                  applyFormat("createLink", href);
                  event.currentTarget.reset();
                }}
              >
                <input
                  type="url"
                  name="href"
                  aria-label="URL del enlace"
                  placeholder="https://"
                  pattern="https?://.+"
                  required
                />
                <button type="submit">Aplicar</button>
              </form>
            </details>
          </div>
        </details>
      </div>
      {headings.filter(Boolean).length > 1 && (
        <details className={styles.documentIndex}>
          <summary>Índice del escrito</summary>
          <ol>
            {headings.map(
              (title, index) =>
                title && (
                  <li key={index}>
                    <button
                      type="button"
                      onClick={() => {
                        editor.current
                          ?.querySelectorAll("h1, h2, h3")
                          [index]?.scrollIntoView({ block: "center" });
                      }}
                    >
                      {title}
                    </button>
                  </li>
                ),
            )}
          </ol>
        </details>
      )}
      <div
        ref={editor}
        className={styles.docSheet}
        role="textbox"
        aria-multiline="true"
        aria-label="Escrito completo"
        contentEditable
        dangerouslySetInnerHTML={initialContent}
        onInput={(event) => {
          save(event.currentTarget.innerHTML);
          readSelection();
        }}
        onPaste={(event) => {
          event.preventDefault();
          document.execCommand(
            "insertText",
            false,
            event.clipboardData.getData("text/plain"),
          );
        }}
        onDrop={(event) => event.preventDefault()}
      />
    </>
  );
}

function OriginalDocument({ file }: { file: File }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const nextUrl = URL.createObjectURL(file);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [file]);

  return url ? (
    <a className={styles.btnGhost} href={url} download={file.name}>
      Descargar original
    </a>
  ) : null;
}

type CaseFile = {
  questionnaire?: SavedBuilder;
  template?: SavedBuilder;
  id: string;
  numeroExpediente: string;
  titulo: string;
  materia: string;
  juzgado: string;
  etapaProcesal: string;
  cliente: string;
  rfc: string;
  tipoCliente: "Cliente físico" | "Cliente moral";
  pendienteCliente?: string;
  contraparte: string;
  estado: CaseStatus;
  etiquetaEstado: string;
  proximoTermino: string;
  ultimaActuacion: string;
  horasRegistradas: number;
  metaHoras: number;
  actuaciones: { fecha: string; descripcion: string }[];
  terminos: AgendaEvent[];
};

const INITIAL_CASES: CaseFile[] = [
  {
    id: "exp-1",
    numeroExpediente: "EXP-2026/0418",
    titulo: "Constructora del Norte vs. Grupo Vial",
    materia: "Mercantil",
    juzgado: "Juzgado 4º de lo Mercantil",
    etapaProcesal: "Desahogo de pruebas",
    cliente: "Constructora del Norte S.A.",
    rfc: "CDN010101AB1",
    tipoCliente: "Cliente moral",
    pendienteCliente: "Estados financieros dictaminados",
    contraparte: "Grupo Vial del Centro",
    estado: "critico",
    etiquetaEstado: "Vence en 18h",
    proximoTermino: "Mañana · 14:00 (Contestación de vista)",
    ultimaActuacion: "Acuerdo admisorio de pericial contable",
    horasRegistradas: 24.5,
    metaHoras: 30,
    actuaciones: [
      {
        fecha: "Hoy · 09:15",
        descripcion: "Notificación electrónica de acuerdo admisorio",
      },
      { fecha: "28 Nov", descripcion: "Presentación de pliego de posiciones" },
      {
        fecha: "24 Nov",
        descripcion: "Audiencia preliminar celebrada sin incidentes",
      },
    ],
    terminos: [
      {
        fecha: "Mañana · 14:00",
        orden: "2026-12-02T14:00",
        titulo: "Desahogo de vista sobre pericial",
        critico: true,
      },
      {
        fecha: "08 Dic",
        orden: "2026-12-08",
        titulo: "Exhibición de estados financieros",
      },
    ],
  },
  {
    id: "exp-2",
    numeroExpediente: "EXP-2026/0382",
    titulo: "Sucesión Intestamentaria Morales",
    materia: "Civil / Familiar",
    juzgado: "Juzgado 2º Familiar",
    etapaProcesal: "Inventario y avalúo",
    cliente: "Elena Morales",
    rfc: "MOEL900101AB1",
    tipoCliente: "Cliente físico",
    pendienteCliente: "Inventario de bienes firmado",
    contraparte: "Coherederos Morales",
    estado: "audiencia",
    etiquetaEstado: "Audiencia hoy",
    proximoTermino: "Hoy · 12:30 (Junta de herederos)",
    ultimaActuacion: "Designación de perito valuador",
    horasRegistradas: 14.0,
    metaHoras: 20,
    actuaciones: [
      {
        fecha: "Ayer · 16:40",
        descripcion: "Confirmación de sala 3 para junta de herederos",
      },
      {
        fecha: "25 Nov",
        descripcion: "Ingreso de avalúo catastral actualizado",
      },
    ],
    terminos: [
      {
        fecha: "Hoy · 12:30",
        orden: "2026-12-01T12:30",
        tipo: "audiencia",
        titulo: "Audiencia de junta de herederos",
        critico: false,
      },
      {
        fecha: "12 Dic",
        orden: "2026-12-12",
        titulo: "Entrega de proyecto de partición",
      },
    ],
  },
  {
    id: "exp-3",
    numeroExpediente: "EXP-2026/0509",
    titulo: "Amparo Indirecto · Clínica San Mateo",
    materia: "Administrativo",
    juzgado: "Juzgado 7º de Distrito",
    etapaProcesal: "Suspensión definitiva",
    cliente: "Clínica San Mateo",
    rfc: "CSM010101AB1",
    tipoCliente: "Cliente moral",
    pendienteCliente: "Copia de la notificación sanitaria",
    contraparte: "Dirección de Regulación Sanitaria",
    estado: "en_curso",
    etiquetaEstado: "En curso",
    proximoTermino: "10 Dic · Audiencia constitucional",
    ultimaActuacion: "Informe justificado rendido por autoridad",
    horasRegistradas: 18.0,
    metaHoras: 25,
    actuaciones: [
      { fecha: "29 Nov", descripcion: "Recepción de informe justificado" },
      { fecha: "21 Nov", descripcion: "Concesión de suspensión provisional" },
    ],
    terminos: [
      {
        fecha: "10 Dic · 10:00",
        orden: "2026-12-10T10:00",
        tipo: "audiencia",
        titulo: "Audiencia constitucional",
      },
    ],
  },
  {
    id: "exp-4",
    numeroExpediente: "EXP-2026/0294",
    titulo: "Rescisión Laboral · Torres vs. Logística MX",
    materia: "Laboral",
    juzgado: "Tribunal Laboral Federal 1º",
    etapaProcesal: "Etapa de juicio",
    cliente: "Logística MX",
    rfc: "LMX010101AB1",
    tipoCliente: "Cliente moral",
    pendienteCliente: "Recibos de nómina del último trimestre",
    contraparte: "R. Torres",
    estado: "en_curso",
    etiquetaEstado: "En curso",
    proximoTermino: "15 Dic · Alegatos finales",
    ultimaActuacion: "Cierre de instrucción",
    horasRegistradas: 11.5,
    metaHoras: 16,
    actuaciones: [
      { fecha: "27 Nov", descripcion: "Auto de cierre de instrucción" },
    ],
    terminos: [
      {
        fecha: "15 Dic · 18:00",
        orden: "2026-12-15T18:00",
        titulo: "Presentación de alegatos por escrito",
      },
    ],
  },
  {
    id: "exp-5",
    numeroExpediente: "EXP-2026/0522",
    titulo: "Revisión de contrato de suministro",
    materia: "Mercantil",
    juzgado: "Por definir",
    etapaProcesal: "Revisión documental",
    cliente: "Constructora del Norte S.A.",
    rfc: "CDN010101AB1",
    tipoCliente: "Cliente moral",
    pendienteCliente: "Borrador del contrato de suministro",
    contraparte: "Distribuidora Industrial del Norte",
    estado: "en_curso",
    etiquetaEstado: "En curso",
    proximoTermino: "",
    ultimaActuacion: "Solicitud de contrato al cliente",
    horasRegistradas: 0,
    metaHoras: 8,
    actuaciones: [
      { fecha: "1 Dic", descripcion: "Solicitud de contrato al cliente" },
    ],
    terminos: [],
  },
];

const TABS: { id: InspectorTab; label: string }[] = [
  { id: "resumen", label: "Resumen" },
  { id: "actuaciones", label: "Actuaciones" },
  { id: "terminos", label: "Términos" },
  { id: "horas", label: "Horas" },
];

type CaseFormState = {
  id?: string;
  numeroExpediente: string;
  titulo: string;
  materia: string;
  juzgado: string;
  etapaProcesal: string;
  cliente: string;
  rfc: string;
  tipoCliente: "Cliente físico" | "Cliente moral";
  contraparte: string;
  estado: CaseStatus;
  etiquetaEstado: string;
  proximoTermino: string;
};

export function Overview() {
  const [driveThreads, setDriveThreads] = useState<DriveThread[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorReturn, setEditorReturn] = useState<"drive" | "expedientes">(
    "expedientes",
  );
  const [editorDocument, setEditorDocument] = useState<{
    item: DriveDocument;
    index: number;
    reviewSource?: number;
  } | null>(null);
  const [driveFiles, setDriveFiles] = useState<
    Record<string, { file: File; folder: string }[]>
  >({});
  const [driveFolders, setDriveFolders] = useState<Record<string, string[]>>(
    {},
  );
  const [driveSelection, setDriveSelection] = useState<{
    caseId: string;
    documentIndex: number;
  } | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [questionnaireResponses, setQuestionnaireResponses] = useState<
    Record<string, string[]>
  >({});
  const [draftReview, setDraftReview] = useState<{
    caseId: string;
    html: string;
    missing: string[];
  } | null>(null);
  const [draftRevision, setDraftRevision] = useState(0);
  const [clientDeliveries, setClientDeliveries] = useState<
    Record<string, ClientDelivery>
  >({});
  const [cases, setCases] = useState<CaseFile[]>(INITIAL_CASES);
  const [section, setSection] = useState<NavSection>("hoy");
  const [selectedId, setSelectedId] = useState<string>(INITIAL_CASES[0].id);
  const [showCase, setShowCase] = useState(false);
  const [caseFromAgenda, setCaseFromAgenda] = useState(false);
  const [tab, setTab] = useState<InspectorTab>("resumen");
  const [editingForm, setEditingForm] = useState<CaseFormState | null>(null);
  const [builders, setBuilders] = useState({
    templates: [exampleTemplate],
    questionnaires: [exampleQuestionnaire],
  });

  const openCase = (
    id: string,
    targetTab: InspectorTab = "resumen",
    targetSection: "hoy" | "portal" = "hoy",
  ) => {
    setCaseFromAgenda(section === "terminos");
    setSelectedId(id);
    setShowCase(targetSection === "hoy");
    setTab(targetTab);
    setSection(targetSection);
  };

  const updateActiveCase = <K extends keyof CaseFile>(
    field: K,
    value: CaseFile[K],
  ) => {
    setCases((prev) =>
      prev.map((c) => (c.id === activeCase.id ? { ...c, [field]: value } : c)),
    );
  };

  const openEditModal = (c: CaseFile) =>
    setEditingForm({
      id: c.id,
      numeroExpediente: c.numeroExpediente,
      titulo: c.titulo,
      materia: c.materia,
      juzgado: c.juzgado,
      etapaProcesal: c.etapaProcesal,
      cliente: c.cliente,
      rfc: c.rfc,
      tipoCliente: c.tipoCliente,
      contraparte: c.contraparte,
      estado: c.estado,
      etiquetaEstado: c.etiquetaEstado,
      proximoTermino: c.proximoTermino,
    });

  const handleSaveCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingForm || !editingForm.titulo.trim()) return;

    if (editingForm.id) {
      setCases((prev) =>
        prev.map((c) =>
          c.id === editingForm.id ? { ...c, ...editingForm } : c,
        ),
      );
    } else {
      const choices = new FormData(e.currentTarget as HTMLFormElement);
      const template = builders.templates.find(
        (item) => item.id === choices.get("template"),
      );
      const questionnaire = builders.questionnaires.find(
        (item) => item.id === choices.get("questionnaire"),
      );
      const newId = `exp-${Date.now()}`;
      const newCase: CaseFile = {
        ...editingForm,
        questionnaire,
        template,
        id: newId,
        ultimaActuacion: "Alta de expediente",
        horasRegistradas: 0,
        metaHoras: 20,
        actuaciones: [{ fecha: "Hoy", descripcion: "Apertura de expediente" }],
        terminos: [
          {
            fecha: editingForm.proximoTermino || "Por definir",
            titulo: "Primer término",
            critico: editingForm.estado === "critico",
            tipo: editingForm.estado === "audiencia" ? "audiencia" : undefined,
          },
        ],
      };
      setCases((prev) => [newCase, ...prev]);
      if (template)
        setDrafts((previous) => ({
          ...previous,
          [newId]: draftFromTemplate(template, newCase).html,
        }));
      setSelectedId(newId);
    }
    setEditingForm(null);
  };

  const activeCase = cases.find((item) => item.id === selectedId) ?? cases[0];
  const editingFromDrive =
    section === "expedientes" && editorOpen && editorReturn === "drive";
  const sourceDocument = editingFromDrive ? editorDocument?.item : undefined;
  const primaryDraft =
    sourceDocument?.name === "Escrito de desahogo de vista" &&
    !sourceDocument.file;
  const draftKey =
    sourceDocument && !primaryDraft
      ? `${activeCase.id}/document/${editorDocument?.index}`
      : activeCase.id;
  const delivery = clientDeliveries[activeCase.id];
  const activeDelivery =
    delivery?.request === activeCase.pendienteCliente ? delivery : undefined;

  function openArchivedDocument(
    caseId: string,
    document: DriveDocument,
    index: number,
    reviewSource?: number,
  ) {
    setSelectedId(caseId);
    setEditorDocument({ item: document, index, reviewSource });
    setDriveSelection({ caseId, documentIndex: index });
    setEditorReturn("drive");
    setEditorOpen(true);
    setSection("expedientes");
  }

  return (
    <div className={styles.shell}>
      <ChatNotch
        onOpen={() => {
          setShowCase(false);
          setSection("hoy");
        }}
      />
      <aside className={styles.sidebar} aria-label="Navegación del despacho">
        <div className={styles.sidebarTop}>
          <div className={styles.sidebarHeaderRow}>
            <div className={styles.brand}>
              <div className={styles.brandMark} aria-hidden="true">
                G
              </div>
              <div className={styles.brandText}>
                <span className={styles.brandName}>Galeeux</span>
              </div>
            </div>
          </div>

          <nav className={styles.navGroup} aria-label="Principal">
            <div className={styles.navCluster}>
              <button
                type="button"
                onClick={() => {
                  setShowCase(false);
                  setSection("hoy");
                }}
                data-tooltip="Chat"
                aria-label="Chat"
                aria-current={section === "hoy" ? "page" : undefined}
                className={`${styles.navItem} ${section === "hoy" ? styles.navItemActive : ""}`}
              >
                <span className={styles.navLeft}>
                  <span className={styles.navIconTile}>
                    <svg
                      className={styles.navIcon}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 3 14.5 9.5 21 12 14.5 14.5 12 21 9.5 14.5 3 12 9.5 9.5Z" />
                    </svg>
                  </span>
                  <span className={styles.navText}>Chat</span>
                </span>
              </button>
            </div>
            <div
              className={styles.navCluster}
              role="group"
              aria-label="Despacho"
            >
              <span className={styles.navLabel}>Despacho</span>
              <button
                type="button"
                onClick={() => {
                  setEditorOpen(false);
                  setSection("expedientes");
                }}
                data-tooltip="Expedientes"
                aria-label="Expedientes"
                aria-current={
                  section === "expedientes" || section === "drive"
                    ? "page"
                    : undefined
                }
                className={`${styles.navItem} ${
                  section === "expedientes" || section === "drive"
                    ? styles.navItemActive
                    : ""
                }`}
              >
                <span className={styles.navLeft}>
                  <span className={styles.navIconTile}>
                    <svg
                      className={styles.navIcon}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
                      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                      <path d="M10 9H8" />
                      <path d="M16 13H8" />
                      <path d="M16 17H8" />
                    </svg>
                  </span>
                  <span className={styles.navText}>Expedientes</span>
                </span>
                <span className={styles.navBadge}>{cases.length}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSection("terminos");
                }}
                data-tooltip="Agenda (Tareas)"
                aria-label="Agenda (Tareas)"
                aria-current={section === "terminos" ? "page" : undefined}
                className={`${styles.navItem} ${
                  section === "terminos" ? styles.navItemActive : ""
                }`}
              >
                <span className={styles.navLeft}>
                  <span className={styles.navIconTile}>
                    <svg
                      className={styles.navIcon}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M8 2v4" />
                      <path d="M16 2v4" />
                      <rect width="18" height="18" x="3" y="4" rx="2" />
                      <path d="M3 10h18" />
                    </svg>
                  </span>
                  <span className={styles.navText}>Agenda (Tareas)</span>
                </span>
              </button>
            </div>
            <div
              className={styles.navCluster}
              role="group"
              aria-label="Clientes"
            >
              <span className={styles.navLabel}>Clientes</span>
              <button
                type="button"
                onClick={() => setSection("portal")}
                data-tooltip="Portal del cliente"
                aria-label="Portal del cliente"
                aria-current={section === "portal" ? "page" : undefined}
                className={`${styles.navItem} ${
                  section === "portal" ? styles.navItemActive : ""
                }`}
              >
                <span className={styles.navLeft}>
                  <span className={styles.navIconTile}>
                    <svg
                      className={styles.navIcon}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  </span>
                  <span className={styles.navText}>Portal del cliente</span>
                </span>
              </button>
            </div>
          </nav>
        </div>

        <div className={styles.sidebarFooter}>
          <div className={styles.lawyerCard}>
            <div className={styles.avatar} aria-hidden="true">
              AT
            </div>
            <div className={styles.lawyerMeta}>
              <span className={styles.lawyerName}>Lic. Ana Torres</span>
              <span className={styles.lawyerRole}>Socia · Litigio</span>
            </div>
          </div>
        </div>
      </aside>

      <main id="main-content" className={styles.main}>
        <header
          className={`${styles.topbar} ${section === "hoy" && !showCase ? styles.hiddenChatHeading : ""}`}
        >
          <div className={styles.titleBlock}>
            <h1 className={styles.pageTitle}>
              {section === "hoy"
                ? showCase
                  ? "Expediente"
                  : "Asistente de IA"
                : section === "expedientes"
                  ? "Expedientes"
                  : section === "drive"
                    ? "Archivos"
                    : section === "portal"
                      ? "Portal del cliente"
                      : "Agenda (Tareas)"}
            </h1>
          </div>
          {(section === "expedientes" ||
            section === "drive" ||
            (section === "hoy" && showCase)) && (
            <nav
              className={styles.workspaceTabs}
              aria-label="Espacio de expedientes"
            >
              <button
                type="button"
                aria-pressed={section !== "drive"}
                onClick={() => {
                  setEditorOpen(false);
                  setSection("expedientes");
                }}
              >
                Expedientes
              </button>
              <button
                type="button"
                aria-pressed={section === "drive"}
                onClick={() => setSection("drive")}
              >
                Archivos
              </button>
            </nav>
          )}
        </header>

        {section === "expedientes" && !editorOpen && (
          <section
            className={styles.workspaceCases}
            aria-label="Lista de expedientes"
          >
            <div className={styles.workspaceTabs}>
              <button
                type="button"
                onClick={() => {
                  setBuilders({
                    templates: [exampleTemplate, ...readBuilders("template")],
                    questionnaires: [
                      exampleQuestionnaire,
                      ...readBuilders("questionnaire"),
                    ],
                  });
                  setEditingForm({
                    numeroExpediente: `EXP-${new Date().getFullYear()}/${String(Date.now()).slice(-6)}`,
                    titulo: "",
                    materia: "",
                    juzgado: "",
                    etapaProcesal: "",
                    cliente: "",
                    rfc: "",
                    tipoCliente: "Cliente físico",
                    contraparte: "",
                    estado: "en_curso",
                    etiquetaEstado: "En curso",
                    proximoTermino: "",
                  });
                }}
              >
                Nuevo expediente
              </button>
            </div>
            <table>
              <caption>Lista de expedientes</caption>
              <thead>
                <tr>
                  <th scope="col">RFC</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Folio</th>
                  <th scope="col">Asunto</th>
                  <th scope="col">Etapa</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Contacto</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((item) => (
                  <tr key={item.id}>
                    <td className={styles.caseNumber}>
                      {item.rfc || "Pendiente"}
                    </td>
                    <td>
                      {item.cliente}
                      <small>{item.tipoCliente}</small>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={styles.folioButton}
                        onClick={() => {
                          setSelectedId(item.id);
                          setEditorReturn("expedientes");
                          setEditorOpen(true);
                        }}
                      >
                        {item.numeroExpediente}
                      </button>
                    </td>
                    <td>
                      <strong>{item.titulo}</strong>
                      <small>{item.materia}</small>
                    </td>
                    <td>{item.etapaProcesal}</td>
                    <td>
                      <span className={styles.urgencyTag}>
                        {item.etiquetaEstado}
                      </span>
                    </td>
                    <td>
                      <div className={styles.caseContact}>
                        <a
                          href="https://wa.me/?text=Hola"
                          target="_blank"
                          rel="noreferrer"
                          aria-label="WhatsApp"
                          title="WhatsApp"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.55L3.5 21l1.45-4.6A8.5 8.5 0 1 1 20.5 12Z" />
                            <path d="M9.12 7.85c-.65-.22-1.36.4-1.36 1.22 0 2.65 4.5 7.15 7.15 7.15.82 0 1.44-.71 1.22-1.36l-.38-.9-1.9-.88-.82.9a7.1 7.1 0 0 1-3.01-3l.9-.83-.88-1.9Z" />
                          </svg>
                        </a>
                        <a
                          href="mailto:"
                          aria-label="Correo electrónico"
                          title="Correo electrónico"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <path d="m4 7 8 6 8-6" />
                          </svg>
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!cases.length && <p>No hay expedientes con esa búsqueda.</p>}
          </section>
        )}

        {section === "hoy" && showCase && (
          <div className={styles.casePage}>
            <button
              type="button"
              className={styles.btnGhost}
              onClick={() => {
                setShowCase(false);
                setEditorOpen(false);
                setSection(caseFromAgenda ? "terminos" : "expedientes");
              }}
            >
              {caseFromAgenda ? "Volver a la agenda" : "Volver a expedientes"}
            </button>
            <section
              className={styles.inspector}
              aria-label="Inspector del expediente"
            >
              <div className={styles.inspectorHeader}>
                <div>
                  <div className={styles.inspectorEyebrow}>
                    {activeCase.numeroExpediente} · {activeCase.materia}
                  </div>
                  <h2 className={styles.inspectorTitle}>{activeCase.titulo}</h2>
                  <div className={styles.inspectorMeta}>
                    {activeCase.juzgado} · Etapa: {activeCase.etapaProcesal}
                  </div>
                </div>
                <div className={styles.inspectorActions}>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={() => setSection("drive")}
                  >
                    Ver documentos
                  </button>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={() => openEditModal(activeCase)}
                  >
                    Editar variables
                  </button>
                </div>
              </div>

              <div
                className={styles.tabs}
                role="tablist"
                aria-label="Secciones del expediente"
              >
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    className={`${styles.tab} ${tab === t.id ? styles.tabActive : ""}`}
                    onClick={() => setTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className={styles.tabBody} role="tabpanel">
                {tab === "resumen" && (
                  <>
                    <div className={styles.detailGrid}>
                      <div className={styles.detailCard}>
                        <span className={styles.detailLabel}>Cliente</span>
                        <span className={styles.detailValue}>
                          {activeCase.cliente}
                        </span>
                        <span className={styles.detailLabel}>
                          {activeCase.tipoCliente} · RFC {activeCase.rfc}
                        </span>
                      </div>
                      <div className={styles.detailCard}>
                        <span className={styles.detailLabel}>Contraparte</span>
                        <span className={styles.detailValue}>
                          {activeCase.contraparte}
                        </span>
                      </div>
                      <div className={styles.detailCard}>
                        <span className={styles.detailLabel}>
                          Próximo término
                        </span>
                        <span className={styles.detailValue}>
                          {activeCase.proximoTermino}
                        </span>
                      </div>
                      <div className={styles.detailCard}>
                        <span className={styles.detailLabel}>
                          Última actuación
                        </span>
                        <span className={styles.detailValue}>
                          {activeCase.ultimaActuacion}
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {tab === "actuaciones" && (
                  <div className={styles.timelineList}>
                    {activeCase.actuaciones.map((act, idx) => (
                      <div key={idx} className={styles.timelineItem}>
                        <span className={styles.timelineTitle}>
                          {act.descripcion}
                        </span>
                        <span className={styles.timelineDate}>{act.fecha}</span>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "terminos" && (
                  <div className={styles.timelineList}>
                    {activeCase.terminos.map((term, idx) => (
                      <div key={idx} className={styles.timelineItem}>
                        <span className={styles.timelineTitle}>
                          {term.titulo}
                        </span>
                        <span
                          className={`${styles.timelineDate} ${
                            term.critico ? styles.pulseMetaCritical : ""
                          }`}
                        >
                          {term.fecha}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "horas" && (
                  <div className={styles.detailGrid}>
                    <div className={styles.detailCard}>
                      <span className={styles.detailLabel}>
                        Horas registradas
                      </span>
                      <span className={styles.detailValue}>
                        {activeCase.horasRegistradas} hrs
                      </span>
                    </div>
                    <div className={styles.detailCard}>
                      <span className={styles.detailLabel}>
                        Presupuesto del asunto
                      </span>
                      <span className={styles.detailValue}>
                        {activeCase.metaHoras} hrs
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {section === "expedientes" && editorOpen && (
          <div className={styles.expDocWorkspace}>
            <div className={styles.editorToolbar}>
              <div className={styles.editorIdentity}>
                <span className={styles.caseNumber}>
                  {activeCase.numeroExpediente}
                </span>
                <strong>{sourceDocument?.name ?? activeCase.titulo}</strong>
              </div>
              {sourceDocument?.file && (
                <div className={styles.editorOriginal}>
                  <small>
                    El borrador y el archivo original están disponibles por
                    separado en este mock.
                  </small>
                  <OriginalDocument key={draftKey} file={sourceDocument.file} />
                </div>
              )}
              {editingFromDrive && (
                <button
                  type="button"
                  className={styles.btnGhost}
                  onClick={() => {
                    setEditorOpen(false);
                    setSection("drive");
                  }}
                >
                  Volver a la carpeta
                </button>
              )}
            </div>
            <section
              className={styles.docCanvas}
              id="case-document"
              aria-label="Editor del expediente"
            >
              <CaseDraft
                key={`${draftKey}:${draftRevision}`}
                item={activeCase}
                sourceDocument={primaryDraft ? undefined : sourceDocument}
                initialHTML={drafts[draftKey]}
                reviewSource={
                  editingFromDrive ? editorDocument?.reviewSource : undefined
                }
                save={(html) =>
                  setDrafts((previous) => ({ ...previous, [draftKey]: html }))
                }
              />
            </section>

            <aside
              className={styles.varsPanel}
              id="case-variables"
              aria-label="Variables del expediente"
            >
              <div className={styles.varsPanelHeader}>
                <h2 className={styles.varsPanelTitle}>
                  Variables del expediente
                </h2>
                <span className={styles.editorHint}>
                  Se reflejan al instante en el escrito.
                </span>
              </div>

              <div className={styles.varsPanelBody}>
                {sourceDocument?.review && (
                  <details className={styles.workflowDisclosure}>
                    <summary>Comparar con una nueva versión</summary>
                    <DocumentVersions
                      example={{
                        name: sourceDocument.name,
                        text: sourceDocument.review
                          .map((entry) => entry.fragment)
                          .join("\n"),
                      }}
                    />
                  </details>
                )}
                {activeCase.template &&
                  questionnaireResponses[activeCase.id] &&
                  draftKey === activeCase.id && (
                    <div className={styles.workflowDisclosure}>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={() => {
                          const template = activeCase.template;
                          if (template)
                            setDraftReview({
                              caseId: activeCase.id,
                              ...draftFromTemplate(
                                template,
                                activeCase,
                                questionnaireResponses[activeCase.id],
                              ),
                            });
                        }}
                      >
                        Preparar borrador con respuestas
                      </button>
                    </div>
                  )}
                {activeDelivery && (
                  <details className={styles.workflowDisclosure}>
                    <summary>Entrega del cliente</summary>
                    <OriginalDocument
                      key={activeDelivery.file.name}
                      file={activeDelivery.file}
                    />
                    <DeliveryReview
                      key={`${activeCase.id}:${activeDelivery.file.name}:${activeDelivery.file.lastModified}`}
                      delivery={activeDelivery}
                      onReturn={(observation) => {
                        const id = activeCase.id;
                        setClientDeliveries((previous) =>
                          previous[id]?.file === activeDelivery.file
                            ? {
                                ...previous,
                                [id]: { ...activeDelivery, observation },
                              }
                            : previous,
                        );
                      }}
                    />
                  </details>
                )}
                <div className={styles.varGroup}>
                  <div className={styles.varGroupTitle}>Datos del juicio</div>
                  <label className={styles.varRow}>
                    <span className={styles.varKey}>Expediente</span>
                    <input
                      className={styles.varInput}
                      value={activeCase.numeroExpediente}
                      onChange={(e) =>
                        updateActiveCase("numeroExpediente", e.target.value)
                      }
                    />
                  </label>
                  <label className={styles.varRow}>
                    <span className={styles.varKey}>Asunto</span>
                    <textarea
                      className={styles.varInput}
                      rows={2}
                      value={activeCase.titulo}
                      onChange={(e) =>
                        updateActiveCase("titulo", e.target.value)
                      }
                    />
                  </label>
                  <label className={styles.varRow}>
                    <span className={styles.varKey}>Juzgado</span>
                    <input
                      className={styles.varInput}
                      value={activeCase.juzgado}
                      onChange={(e) =>
                        updateActiveCase("juzgado", e.target.value)
                      }
                    />
                  </label>
                  <label className={styles.varRow}>
                    <span className={styles.varKey}>Etapa</span>
                    <input
                      className={styles.varInput}
                      value={activeCase.etapaProcesal}
                      onChange={(e) =>
                        updateActiveCase("etapaProcesal", e.target.value)
                      }
                    />
                  </label>
                </div>

                <div className={styles.varGroup}>
                  <div className={styles.varGroupTitle}>Partes</div>
                  <label className={styles.varRow}>
                    <span className={styles.varKey}>Cliente</span>
                    <input
                      className={styles.varInput}
                      value={activeCase.cliente}
                      onChange={(e) =>
                        updateActiveCase("cliente", e.target.value)
                      }
                    />
                  </label>
                  <label className={styles.varRow}>
                    <span className={styles.varKey}>RFC</span>
                    <input
                      className={styles.varInput}
                      maxLength={13}
                      value={activeCase.rfc}
                      onChange={(event) =>
                        updateActiveCase(
                          "rfc",
                          event.target.value.toUpperCase(),
                        )
                      }
                    />
                  </label>
                  <label className={styles.varRow}>
                    <span className={styles.varKey}>Tipo de usuario</span>
                    <select
                      className={styles.varInput}
                      value={activeCase.tipoCliente}
                      onChange={(event) =>
                        updateActiveCase(
                          "tipoCliente",
                          event.target.value === "Cliente físico"
                            ? "Cliente físico"
                            : "Cliente moral",
                        )
                      }
                    >
                      <option>Cliente físico</option>
                      <option>Cliente moral</option>
                    </select>
                  </label>
                  <label className={styles.varRow}>
                    <span className={styles.varKey}>Contraparte</span>
                    <input
                      className={styles.varInput}
                      value={activeCase.contraparte}
                      onChange={(e) =>
                        updateActiveCase("contraparte", e.target.value)
                      }
                    />
                  </label>
                </div>

                <div className={styles.varGroup}>
                  <div className={styles.varGroupTitle}>Plazos</div>
                  <label className={styles.varRow}>
                    <span className={styles.varKey}>Término</span>
                    <textarea
                      className={styles.varInput}
                      rows={2}
                      value={activeCase.proximoTermino}
                      onChange={(e) =>
                        updateActiveCase("proximoTermino", e.target.value)
                      }
                    />
                  </label>
                </div>
              </div>
            </aside>
          </div>
        )}

        <Agenda
          hidden={section !== "terminos"}
          cases={cases}
          openCase={(id, source) => {
            if (source)
              openArchivedDocument(
                id,
                source.document,
                source.index,
                source.paragraph,
              );
            else openCase(id, "terminos");
          }}
        />
        {(section === "drive" ||
          editingFromDrive ||
          (section === "hoy" && !showCase)) && (
          <div style={{ display: editingFromDrive ? "none" : "contents" }}>
            <Drive
              key={section === "hoy" ? "assistant" : "library"}
              savedFiles={driveFiles[activeCase.id] ?? []}
              folders={driveFolders[activeCase.id] ?? []}
              createFolder={(name) =>
                setDriveFolders((previous) => ({
                  ...previous,
                  [activeCase.id]: [...(previous[activeCase.id] ?? []), name],
                }))
              }
              saveFiles={(files) =>
                setDriveFiles((previous) => ({
                  ...previous,
                  [activeCase.id]: [
                    ...(previous[activeCase.id] ?? []),
                    ...files,
                  ],
                }))
              }
              caseId={activeCase.id}
              cases={cases}
              selectCase={(id, documentIndex = 0) => {
                setSelectedId(id);
                setDriveSelection({ caseId: id, documentIndex });
              }}
              documentIndex={
                driveSelection?.caseId === activeCase.id
                  ? driveSelection.documentIndex
                  : 0
              }
              mode={section === "hoy" ? "chat" : "todos"}
              openDocument={(item, index, reviewSource) =>
                openArchivedDocument(activeCase.id, item, index, reviewSource)
              }
              createClauseTask={(document, index, paragraph, date, title) => {
                const event: AgendaEvent = {
                  fecha: new Intl.DateTimeFormat("es-MX", {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  }).format(new Date(`${date}T00:00:00Z`)),
                  orden: date,
                  titulo: title,
                  source: { document, index, paragraph },
                };
                setCases((previous) =>
                  previous.map((item) =>
                    item.id === activeCase.id
                      ? { ...item, terminos: [...item.terminos, event] }
                      : item,
                  ),
                );
              }}
              threads={driveThreads}
              setThreads={setDriveThreads}
              folio={activeCase.numeroExpediente}
              title={activeCase.titulo}
              term={activeCase.proximoTermino}
              latestActivity={activeCase.ultimaActuacion}
              hasDocumentSamples={activeCase.id === INITIAL_CASES[0].id}
            />
          </div>
        )}

        {section === "portal" && (
          <ClientPortal
            key={activeCase.id}
            client={activeCase.cliente}
            answers={questionnaireResponses}
            deliveries={clientDeliveries}
            onAnswers={(id, values) =>
              setQuestionnaireResponses((previous) => ({
                ...previous,
                [id]: values,
              }))
            }
            onDelivery={(id, request, file) =>
              setClientDeliveries((previous) => ({
                ...previous,
                [id]: { request, file },
              }))
            }
            cases={cases
              .filter(
                (item) =>
                  item.id === activeCase.id ||
                  (Boolean(activeCase.rfc.trim()) &&
                    item.rfc.trim().toUpperCase() ===
                      activeCase.rfc.trim().toUpperCase()),
              )
              .map((item) => ({
                id: item.id,
                folio: item.numeroExpediente,
                title: item.titulo,
                stage: item.etapaProcesal,
                nextDeadline: item.proximoTermino,
                pendingDocument: item.pendienteCliente,
                latestActivity: item.actuaciones[0],
                questionnaire: item.questionnaire,
              }))}
          />
        )}
      </main>

      {draftReview && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="draft-review-title"
        >
          <section className={styles.modalCard}>
            <header className={styles.modalHeader}>
              <h2 id="draft-review-title">Revisar borrador</h2>
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() => setDraftReview(null)}
              >
                Cerrar
              </button>
            </header>
            {draftReview.missing.length > 0 && (
              <p>Por completar: {draftReview.missing.join(", ")}.</p>
            )}
            <div
              className={styles.draftReviewPreview}
              dangerouslySetInnerHTML={{ __html: draftReview.html }}
            />
            <footer className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => {
                  setDrafts((previous) => ({
                    ...previous,
                    [draftReview.caseId]: draftReview.html,
                  }));
                  setDraftRevision((previous) => previous + 1);
                  setDraftReview(null);
                }}
              >
                Usar como borrador del expediente
              </button>
            </footer>
          </section>
        </div>
      )}
      {editingForm && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Variables del expediente"
        >
          <form className={styles.modalCard} onSubmit={handleSaveCase}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>
                {editingForm.id
                  ? "Editar variables del expediente"
                  : "Nuevo expediente"}
              </h2>
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() => setEditingForm(null)}
              >
                Cerrar
              </button>
            </div>

            <div className={styles.formGrid}>
              {!editingForm.id && (
                <>
                  <label className={styles.formField}>
                    Plantilla de escrito
                    <select
                      name="template"
                      className={styles.formInput}
                      defaultValue=""
                    >
                      <option value="">Sin plantilla</option>
                      {builders.templates.map((item) => (
                        <option value={item.id} key={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.formField}>
                    Cuestionario
                    <select
                      name="questionnaire"
                      className={styles.formInput}
                      defaultValue=""
                    >
                      <option value="">Sin cuestionario</option>
                      {builders.questionnaires.map((item) => (
                        <option value={item.id} key={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <label className={styles.formField}>
                <span className={styles.formLabel}>Número de expediente</span>
                <input
                  className={styles.formInput}
                  value={editingForm.numeroExpediente}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      numeroExpediente: e.target.value,
                    })
                  }
                  required
                />
              </label>

              <label className={styles.formField}>
                <span className={styles.formLabel}>Materia</span>
                <input
                  className={styles.formInput}
                  value={editingForm.materia}
                  onChange={(e) =>
                    setEditingForm({ ...editingForm, materia: e.target.value })
                  }
                  required
                />
              </label>

              <label className={`${styles.formField} ${styles.formFieldFull}`}>
                <span className={styles.formLabel}>Título del asunto</span>
                <input
                  className={styles.formInput}
                  value={editingForm.titulo}
                  onChange={(e) =>
                    setEditingForm({ ...editingForm, titulo: e.target.value })
                  }
                  placeholder="Ej. Constructora del Norte vs. Grupo Vial"
                  required
                />
              </label>

              <label className={styles.formField}>
                <span className={styles.formLabel}>Juzgado</span>
                <input
                  className={styles.formInput}
                  value={editingForm.juzgado}
                  onChange={(e) =>
                    setEditingForm({ ...editingForm, juzgado: e.target.value })
                  }
                />
              </label>

              <label className={styles.formField}>
                <span className={styles.formLabel}>Etapa procesal</span>
                <input
                  className={styles.formInput}
                  value={editingForm.etapaProcesal}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      etapaProcesal: e.target.value,
                    })
                  }
                />
              </label>

              <label className={styles.formField}>
                <span className={styles.formLabel}>Cliente</span>
                <input
                  className={styles.formInput}
                  value={editingForm.cliente}
                  onChange={(e) =>
                    setEditingForm({ ...editingForm, cliente: e.target.value })
                  }
                />
              </label>

              <label className={styles.formField}>
                <span className={styles.formLabel}>RFC</span>
                <input
                  className={styles.formInput}
                  maxLength={13}
                  value={editingForm.rfc}
                  onChange={(event) =>
                    setEditingForm({
                      ...editingForm,
                      rfc: event.target.value.toUpperCase(),
                    })
                  }
                />
              </label>
              <label className={styles.formField}>
                <span className={styles.formLabel}>Tipo de usuario</span>
                <select
                  className={styles.formInput}
                  value={editingForm.tipoCliente}
                  onChange={(event) =>
                    setEditingForm({
                      ...editingForm,
                      tipoCliente:
                        event.target.value === "Cliente físico"
                          ? "Cliente físico"
                          : "Cliente moral",
                    })
                  }
                >
                  <option>Cliente físico</option>
                  <option>Cliente moral</option>
                </select>
              </label>
              <label className={styles.formField}>
                <span className={styles.formLabel}>Contraparte</span>
                <input
                  className={styles.formInput}
                  value={editingForm.contraparte}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      contraparte: e.target.value,
                    })
                  }
                />
              </label>

              <label className={styles.formField}>
                <span className={styles.formLabel}>Estado</span>
                <select
                  className={styles.formSelect}
                  value={editingForm.estado}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      estado: e.target.value as CaseStatus,
                    })
                  }
                >
                  <option value="en_curso">En curso</option>
                  <option value="audiencia">Audiencia</option>
                  <option value="critico">Crítico</option>
                </select>
              </label>

              <label className={styles.formField}>
                <span className={styles.formLabel}>Etiqueta de urgencia</span>
                <input
                  className={styles.formInput}
                  value={editingForm.etiquetaEstado}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      etiquetaEstado: e.target.value,
                    })
                  }
                />
              </label>

              <label className={`${styles.formField} ${styles.formFieldFull}`}>
                <span className={styles.formLabel}>Próximo término</span>
                <input
                  className={styles.formInput}
                  value={editingForm.proximoTermino}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      proximoTermino: e.target.value,
                    })
                  }
                />
              </label>
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => setEditingForm(null)}
              >
                Cancelar
              </button>
              <button type="submit" className={styles.btnPrimary}>
                Guardar expediente
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

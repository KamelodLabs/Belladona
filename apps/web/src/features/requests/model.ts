import type {
  Document,
  FirmData,
  FirmMember,
  RequestItem,
  Share,
} from "../../contracts";
import { authority } from "../firm/model";
import { pendingFields } from "../overview/legal-fields";
import { publish, type Item } from "../overview/model";
import { mail } from "../portal/model";

/**
 * Sending, reminding, extending, revoking: all reach the client, so the firm's
 * one permission model decides. An external never confirms.
 */
export const canSend = (data: FirmData, me?: FirmMember) =>
  !!me && authority(data, me, "client") === "confirm";

export type Draft = {
  name: string;
  email: string;
  expires: string;
  items: RequestItem[];
  /** Documents whose current text is delivered as a copy. */
  ids: string[];
};

/** What would leave, and why it cannot yet. */
export function sendable(draft: Draft, today: string) {
  const items = draft.items.filter((i) => !i.draft && i.label.trim());
  const problem = !draft.name.trim()
    ? "Indica quién recibe la solicitud."
    : !mail(draft.email)
      ? "Indica un correo válido."
      : draft.expires < today
        ? "Elige una fecha de vencimiento a partir de hoy."
        : !items.length && !draft.ids.length
          ? "Agrega una pregunta, un documento o una copia."
          : undefined;
  return { items, problem };
}

const count = (n: number, one: string, many: string) =>
  n + " " + (n === 1 ? one : many);
export const parts = (items: RequestItem[]) => {
  const files = items.filter((i) => i.type === "file").length;
  return { questions: items.length - files, files };
};

export function checks(o: {
  name: string;
  email: string;
  contact?: string;
  items: RequestItem[];
  delivered: string[];
  unverified?: string;
}) {
  const { questions, files } = parts(o.items);
  const known = o.contact?.toLowerCase() === o.email.toLowerCase();
  const leaves = [
    questions && count(questions, "pregunta", "preguntas"),
    files && count(files, "archivo por subir", "archivos por subir"),
  ]
    .filter(Boolean)
    .join(", ");
  return [
    {
      ok: known,
      title: "Destinatario: " + o.name,
      detail:
        o.email +
        (known
          ? " · contacto del cliente en este expediente"
          : " · no es el contacto del cliente en este expediente"),
    },
    {
      ok: true,
      title: "Sale del despacho",
      detail: [leaves, ...o.delivered].filter(Boolean).join(" y "),
    },
    {
      ok: true,
      title: "Sin notas internas ni material de otro expediente",
      detail: "Comentarios y control de cambios no se incluyen",
    },
    ...(o.unverified
      ? [
          {
            ok: false,
            title: "1 afirmación sin verificar en el mensaje",
            detail: `«${o.unverified}». Revísala o quítala antes de enviar.`,
          },
        ]
      : []),
  ];
}

/**
 * What may be delivered: the current text of each clean document of the matter.
 * A copy published earlier never stands in for it.
 */
export function deliverable(docs: Document[], matter: string): Document[] {
  const clean = docs.filter((d) => !pendingFields(d as Item));
  const ids = clean.map((d) => d.id);
  return publish(clean as Item[], { matter, ids }).map((copy) => {
    const source = clean.find((d) => d.id === copy.id)!;
    return {
      ...(copy as Document),
      name: source.name.replace(/\.\w+$/, ""),
      // Only how many there are: that is the version number.
      versions: (source.versions ?? []).map(() => ({
        name: "",
        text: "",
        at: 0,
      })),
      at: source.at,
    };
  });
}

/**
 * Whether the record, read now, still takes this change. A revoked link stays
 * revoked and an expired one is not returned to the client. The server enforces
 * the same transitions.
 */
export function mayChange(
  share: Pick<Share, "status" | "expires"> | undefined,
  kind: "extend" | "revoke" | "return",
  today: string,
) {
  if (share?.status !== "Activo" && share?.status !== "Completado")
    return false;
  return kind !== "return" || (!!share.expires && share.expires >= today);
}

/** The builder's unsent form, one per matter, kept as a workspace preference. */
export type BuilderDraft = {
  name: string;
  email: string;
  span: number;
  items: RequestItem[];
  ids: string[];
};
function drafts(raw: string | undefined): Record<string, BuilderDraft> {
  try {
    return JSON.parse(raw || "{}") ?? {};
  } catch {
    return {};
  }
}
export const savedDraft = (
  raw: string | undefined,
  matter: string,
): BuilderDraft | undefined => drafts(raw)[matter];
/** Without a draft, forgets the matter's one. */
export function keepDraft(
  raw: string | undefined,
  matter: string,
  draft?: BuilderDraft,
) {
  const all = drafts(raw);
  if (draft) all[matter] = draft;
  else delete all[matter];
  return JSON.stringify(all);
}

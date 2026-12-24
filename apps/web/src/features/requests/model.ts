import type { FirmData, FirmMember, RequestItem } from "../../contracts";
import { authority } from "../firm/model";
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

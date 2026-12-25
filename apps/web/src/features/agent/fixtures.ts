/** Example conversations of the frames of the agent (`01-*`), not real data. */
import type { AgentEvent, Entity, StoredCitation } from "../../contracts";
import { demos } from "./demo";

type Demo = keyof typeof demos;

const at = (s: string) => new Date(s).getTime();

const captures: Record<string, string> = {
  c5: "Artículo [número].-\n[texto de ejemplo] sobre la modificación proporcional de la pena.",
  c2a: "[texto de ejemplo] sample wording about a disproportionate detriment on the contract-breaker.",
};

const turn = (name: Demo) => {
  const d = demos[name];
  return {
    q: d.question,
    a: "",
    events: d.events as AgentEvent[],
    citations: (d.events as AgentEvent[]).flatMap((e) =>
      e.type !== "cited"
        ? []
        : [
            (e.citation.source.type === "authority"
              ? {
                  ...e.citation,
                  text: captures[e.citation.id] ?? captures.c2a,
                }
              : e.citation) as StoredCitation,
          ],
    ),
  };
};

export function conversations(): Entity[] {
  const chat = (
    id: string,
    name: string,
    matter: string,
    when: string,
    demo?: Demo,
    counts?: { unverified: number },
  ): Entity => ({
    id,
    kind: "chat",
    name,
    matter,
    at: at(when),
    messages: demo ? [turn(demo)] : [{ q: name, a: "Listo." }],
    counts,
  });
  const unverified = { unverified: 1 };
  return [
    chat(
      "h-plazos",
      demos.confirmacion.title,
      "plaza",
      "2027-01-12T10:48:00",
      "confirmacion",
    ),
    chat(
      "h-riesgo",
      "Riesgo de terminación anticipada antes de 2028",
      "plaza",
      "2027-01-12T10:30:00",
      "fuentes",
    ),
    chat(
      "h-limite",
      demos.autoridad.title,
      "nordhaven",
      "2027-01-12T10:05:00",
      "autoridad",
      unverified,
    ),
    chat(
      "h-crono",
      "Cronología de hechos del juicio 1184/2026",
      "nebula",
      "2027-01-12T09:52:00",
      "trabajando",
    ),
    chat(
      "h-lumbre",
      "Respuesta a la oposición contra LUMBRE",
      "lumbre-m",
      "2027-01-11T16:00:00",
      "cobertura",
    ),
    chat(
      "h-contesta",
      "Contestación de demanda: excepciones procesales",
      "nebula",
      "2027-01-11T15:00:00",
    ),
    chat(
      "h-susp",
      "Suspensión definitiva: requisitos y garantía",
      "amparo",
      "2027-01-11T14:00:00",
      undefined,
      unverified,
    ),
    chat(
      "h-liq",
      "Cálculo de liquidación e indemnización",
      "ortega-m",
      "2027-01-11T13:00:00",
      "interrumpida",
    ),
    chat(
      "h-clausula",
      "Cláusula de confidencialidad y no solicitación",
      "lumbre-m",
      "2027-01-08T12:00:00",
    ),
    chat(
      "h-poliza",
      "Requisitos de la póliza de fianza en arrendamiento",
      "plaza",
      "2026-12-17T12:00:00",
    ),
    chat(
      "h-amparo",
      "Plazo para promover amparo indirecto",
      "",
      "2026-12-09T12:00:00",
    ),
  ];
}

/** Words for the sample answers that carry only their citations. */
export const answered = (items: Entity[]): Entity[] =>
  items.map((d) =>
    d.kind === "chat"
      ? {
          ...d,
          messages: d.messages?.map((m) =>
            m.a || m.events || !m.citations?.length
              ? m
              : {
                  ...m,
                  a: m.citations
                    .map((c) => c.claim ?? `«${c.quote}»`)
                    .join("\n\n"),
                },
          ),
        }
      : d,
  );

/** The files the framed answers cite and no other list holds. */
export const citedDocuments = (): Entity[] =>
  (
    [
      [
        "playbook",
        "Playbook de arrendamiento.docx",
        "plaza",
        4,
        "Pena por terminación anticipada: como máximo dos meses de renta.",
      ],
      [
        "nordhaven-contrato",
        "Nordhaven Supply Contract.pdf",
        "nordhaven",
        12,
        "Cláusula 14.2. El pago por demora es de USD 4,000 por día de demora.",
      ],
      [
        "notificacion",
        "Notificación de oposición.pdf",
        "lumbre-marca",
        1,
        "Se abre el periodo para presentar observaciones a la oposición.",
      ],
      [
        "oposicion",
        "Escrito de oposición.pdf",
        "lumbre-marca",
        2,
        "La marca anterior está registrada en las clases 9 y 42.",
      ],
    ] as const
  ).map(([id, name, matter, page, text]) => ({
    id,
    kind: "doc",
    name,
    matter,
    text: "",
    sheets: [{ page, blocks: [{ text: "[texto de ejemplo] " + text }] }],
    at: at("2026-11-30T09:00:00"),
  }));

/**
 * The sample agenda of the design (page 06), marked as example data. The dates
 * stand in for what the server calculates. Tests and visual checks load it.
 */
import type { DeadlineFacts, Entity, Sheet, Task } from "../../contracts";
import { canon, prefs as firm } from "../matters/fixtures";

export const NOW = "2027-01-12T11:00:00-06:00";
const at = (iso: string) => Date.parse(iso + "-06:00");

const MS = "Mariana Solís",
  DI = "Diego Ibarra",
  FR = "Fernanda Rueda",
  LC = "Luis Carranza";

const mx = "America/Mexico_City";
const places = {
  federal: ["México · federal", mx],
  cdmx: ["México · CDMX", mx],
  bogota: ["Colombia · Bogotá", "America/Bogota"],
  paris: ["París · sede CCI", "Europe/Paris"],
  madrid: ["España · Madrid", "Europe/Madrid"],
  euipo: ["UE · EUIPO", "Europe/Madrid"],
} as const;

type Spec = {
  id: string;
  name: string;
  tag: string;
  matter: string;
  place: keyof typeof places;
  owner: string;
  date?: string;
  /** Wall time in the zone of the place. */
  unconfirmed?: boolean;
  from?: string;
  note?: string;
  source?: DeadlineFacts["source"];
  status?: string;
  display?: DeadlineFacts["display"];
  more?: Partial<DeadlineFacts>;
  ids?: string[];
};

const task = (s: Spec): Task => {
  const [place, zone] = places[s.place];
  const source = s.source ?? (s.from ? "calculated" : "manual");
  const label = s.from ?? s.note;
  return {
    id: s.id,
    kind: "task",
    name: s.name,
    tag: s.tag,
    matter: s.matter,
    owner: s.owner,
    at: at("2027-01-06T09:00"),
    zone,
    ...(s.date && { date: s.date }),
    status: s.status ?? "Pendiente",
    confirmed: !s.unconfirmed,
    ...(s.ids && { ids: s.ids }),
    deadline: {
      source,
      place,
      ...(label && { label }),
      ...(s.display && { display: s.display }),
      ...s.more,
    },
  };
};

const contestacion: Partial<DeadlineFacts> = {
  trace: {
    trigger: { label: "Notificación del emplazamiento", day: "2027-01-05" },
    effective: { day: "2027-01-06", from: "2027-01-07" },
    rule: {
      label: "Contestación en juicio mercantil: 15 días hábiles",
      source: "Código de Comercio",
      url: "https://www.diputados.gob.mx/LeyesBiblio/pdf/CCom.pdf",
    },
    calendar: {
      label: "Días inhábiles · Poder Judicial de la Ciudad de México 2027",
      verifiedAt: "2026-12-08",
      url: "https://www.poderjudicialcdmx.gob.mx/",
    },
    counting: "business_days",
    countingNote: "No cuentan sábados, domingos ni inhábiles",
    lastDay: {
      rule: "Si es inhábil, pasa al siguiente día hábil",
      note: "No se aplicó: el 28 ene es hábil",
    },
    excluded: [
      {
        days: [9, 10, 16, 17, 23, 24].map(
          (d) => "2027-01-" + String(d).padStart(2, "0"),
        ),
        reason: "sábados y domingos",
      },
      { days: ["2027-01-22"], reason: "suspensión de labores" },
    ],
    quote: {
      text: "…emplácese a la parte demandada para que dentro del término de QUINCE DÍAS produzca su contestación y oponga las excepciones que tuviere…",
      docId: "g-acuerdo",
      document: "Acuerdo de admisión 1184-2026.pdf",
      page: 3,
      number: 1,
    },
  },
  proposed: { by: "Agente", at: at("2027-01-05T18:40") },
  confirmedBy: { by: DI, at: at("2027-01-06T09:15") },
  reminders: [3, 1],
  remaining: { businessDays: 11, calendarDays: 16 },
};

const rows: Spec[] = [
  {
    id: "a-desahogo",
    name: "Desahogo de prevención (5 días hábiles)",
    tag: "Plazo procesal",
    matter: "amparo",
    place: "federal",
    owner: DI,
    date: "2027-01-08",
    from: "desde notificación 30 dic",
  },
  {
    id: "a-rentas",
    name: "Enviar al cliente el estado de rentas pagadas",
    tag: "Tarea",
    matter: "plaza",
    place: "cdmx",
    owner: LC,
    date: "2027-01-11",
    display: { week: "Enviar estado de rentas", weekNote: "CDMX" },
  },
  {
    id: "a-junta",
    name: "Junta de litigio",
    tag: "Tarea",
    matter: "nebula",
    place: "cdmx",
    owner: MS,
    date: "2027-01-11T09:00",
    status: "Hecha",
    display: { week: "Junta de litigio" },
  },
  {
    id: "a-informe",
    name: "Informe justificado: vence el plazo de la autoridad",
    tag: "Plazo procesal",
    matter: "amparo",
    place: "federal",
    owner: DI,
    date: "2027-01-12",
    unconfirmed: true,
    from: "desde notificación 18 dic",
    display: {
      week: "Informe justificado de la autoridad",
      weekNote: "México · federal",
      phone: "Informe justificado",
      context: "Amparo 412/2026",
    },
  },
  {
    id: "a-prelim",
    name: "Audiencia preliminar · Juzgado 12.º de lo Civil",
    tag: "Audiencia",
    matter: "nebula",
    place: "cdmx",
    owner: DI,
    date: "2027-01-12T10:00",
    display: { week: "Preliminar · Nébula", phone: "Audiencia preliminar" },
  },
  {
    id: "a-concil",
    name: "Audiencia de conciliación",
    tag: "Audiencia",
    matter: "ortega-m",
    place: "bogota",
    owner: FR,
    date: "2027-01-12T14:00",
    display: { week: "Conciliación", weekNote: "Bogotá 14:00" },
  },
  {
    id: "a-addendum",
    name: "Revisar Addendum 2026 antes de enviarlo",
    tag: "Tarea",
    matter: "plaza",
    place: "cdmx",
    owner: MS,
    date: "2027-01-12T17:00",
    display: {
      week: "Revisar Addendum",
      phone: "Revisar Addendum 2026 v4",
      context: "Plaza Reforma · Mariana Solís",
    },
  },
  {
    id: "a-conferencia",
    name: "Conferencia de gestión del caso",
    tag: "Audiencia",
    matter: "nordhaven",
    place: "paris",
    owner: MS,
    date: "2027-01-13T17:00",
    display: {
      matter: "Arbitraje CCI 27114/2026",
      week: "Conferencia CCI",
      phone: "Conferencia de gestión",
    },
  },
  {
    id: "a-preaviso",
    name: "Preaviso de 60 días: último día para entregar el 14 mar",
    tag: "Venc. contractual",
    matter: "plaza",
    place: "cdmx",
    owner: MS,
    date: "2027-01-13",
    unconfirmed: true,
    from: "60 días antes del 14 mar",
    display: {
      week: "Último aviso (60 d) para 14 mar",
      weekNote: "CDMX",
      phone: "Preaviso: entrega el 14 mar",
      context: "Plaza Reforma · último día",
      rank: "10:30",
    },
  },
  {
    id: "a-llamada",
    name: "Llamada con Rodrigo Mendoza",
    tag: "Tarea",
    matter: "plaza",
    place: "cdmx",
    owner: MS,
    date: "2027-01-13T11:00",
    display: { week: "Rodrigo M.", minutes: 30 },
  },
  {
    id: "a-pruebas",
    name: "Ofrecimiento de pruebas",
    tag: "Plazo procesal",
    matter: "ortega-m",
    place: "bogota",
    owner: FR,
    date: "2027-01-14",
    unconfirmed: true,
    from: "desde audiencia 8 ene",
    display: { week: "Ofrecimiento de pruebas", weekNote: "Bogotá" },
  },
  {
    id: "a-poliza",
    name: "Renovación de póliza de fianza",
    tag: "Venc. contractual",
    matter: "plaza",
    place: "cdmx",
    owner: FR,
    date: "2027-01-15",
    unconfirmed: true,
    from: "desde Póliza de fianza.pdf",
    display: {
      week: "Renovación de póliza de fianza",
      weekNote: "CDMX",
      context: "Plaza Reforma",
    },
  },
  {
    id: "a-replica",
    name: "Escrito de réplica ante el tribunal arbitral",
    tag: "Plazo procesal",
    matter: "nordhaven",
    place: "paris",
    owner: MS,
    date: "2027-01-15T18:00",
    unconfirmed: true,
    from: "Orden procesal n.º 2",
    display: {
      matter: "Arbitraje CCI 27114/2026",
      week: "Réplica",
      phone: "Réplica ante el tribunal arbitral",
      context: "Arbitraje CCI",
    },
  },
  {
    id: "a-firma",
    name: "Firma de convenio modificatorio",
    tag: "Tarea",
    matter: "lumbre-m",
    place: "madrid",
    owner: MS,
    date: "2027-01-15T19:00",
    display: { week: "Firma · Lumbre", weekNote: "Madrid 19:00" },
  },
  {
    id: "a-borrador",
    name: "Borrador de contestación para revisión interna",
    tag: "Tarea",
    matter: "nebula",
    place: "cdmx",
    owner: LC,
    date: "2027-01-20",
    from: "5 días hábiles antes del término",
  },
  {
    id: "a-enviar",
    name: "Enviar borrador a Rodrigo Mendoza",
    tag: "Tarea",
    matter: "nebula",
    place: "cdmx",
    owner: FR,
    date: "2027-01-21",
  },
  {
    id: "a-oposicion",
    name: "Contestación a la oposición",
    tag: "Plazo procesal",
    matter: "marca",
    place: "euipo",
    owner: FR,
    date: "2027-01-25",
    note: "sin regla para este foro",
  },
  {
    id: "a-contestacion",
    name: "Contestación de demanda (15 días hábiles)",
    tag: "Plazo procesal",
    matter: "nebula",
    place: "cdmx",
    owner: DI,
    date: "2027-01-28",
    from: "desde notificación 5 ene",
    more: contestacion,
    ids: ["g-acuerdo", "g-cedula", "g-borrador"],
  },
  // The other two dates the calendar comparison (`Hqvdq`) moves.
  {
    id: "a-incidental",
    name: "Desahogo de vista incidental",
    tag: "Plazo procesal",
    matter: "nebula",
    place: "cdmx",
    owner: DI,
    date: "2027-01-27",
    from: "3 días hábiles",
  },
  {
    id: "a-apelacion",
    name: "Apelación contra auto de 15 ene",
    tag: "Plazo procesal",
    matter: "nebula",
    place: "cdmx",
    owner: DI,
    date: "2027-01-29",
    from: "desde auto 15 ene",
  },
  ...(
    [
      [
        "a-interrogatorio",
        "Preparar interrogatorio de testigos",
        "ortega-m",
        "Laboral Ortega Ruiz",
      ],
      [
        "a-copia",
        "Solicitar copia certificada del acuerdo",
        "amparo",
        "Amparo 412/2026",
      ],
      [
        "a-dictamen",
        "Revisar Dictamen de uso de suelo",
        "plaza",
        "Plaza Reforma",
      ],
      [
        "a-anexos",
        "Integrar anexos de la contestación",
        "nebula",
        "Altavista vs. Nébula",
      ],
    ] as const
  ).map(([id, name, matter, label]): Spec => ({
    id,
    name,
    tag: "Tarea",
    matter,
    place: "cdmx",
    owner: MS,
    display: {
      matter: label,
      week: name.split(" ")[1]!.replace(/^\w/, (c) => c.toUpperCase()),
    },
  })),
];

/** The deadline of `fc0tV`: no rule, so nobody has a date yet. */
export const undated: Task = task({
  id: "a-oposicion",
  name: "Contestación a la oposición",
  tag: "Plazo procesal",
  matter: "marca",
  place: "euipo",
  owner: FR,
  source: "no_rule",
  more: {
    coverage: {
      authority: "EUIPO",
      trigger: { label: "Notificación de la oposición", day: "2027-01-11" },
      source: "Notificación EUIPO oposición.pdf · pág. 1",
      calendarVerifiedAt: "2026-11-12",
    },
  },
});

const quotes = [
  [
    "Desahogar la vista sobre las excepciones",
    "2027-01-14",
    "3 días hábiles desde el 12 ene",
    "…dése vista a la parte actora con las excepciones opuestas por el término de TRES DÍAS…",
    1,
  ],
  [
    "Exhibir el original del contrato de suministro",
    "2027-01-14",
    "3 días hábiles desde el 12 ene",
    "…se requiere a la actora para que exhiba el original del contrato base de la acción dentro de TRES DÍAS…",
    2,
  ],
  [
    "Designar perito en materia contable",
    "2027-01-18",
    "5 días hábiles desde el 12 ene · fijado en el acuerdo",
    "…las partes designarán perito en materia contable en un plazo de CINCO DÍAS…",
    2,
  ],
  [
    "Ofrecimiento de pruebas",
    "2027-01-26",
    "10 días hábiles (excluye 22 ene)",
    "…se abre el juicio a prueba; los primeros DIEZ DÍAS son para su ofrecimiento…",
    3,
  ],
  [
    "Presentar interrogatorio de testigos en sobre cerrado",
    "2027-02-15",
    "3 días hábiles antes de la audiencia",
    "…el interrogatorio deberá exhibirse con TRES DÍAS de anticipación a la audiencia…",
    3,
  ],
  [
    "Audiencia de desahogo de pruebas",
    "2027-02-18",
    "",
    "…se señalan las ONCE HORAS DEL DIECIOCHO DE FEBRERO para la audiencia de desahogo…",
    4,
  ],
] as const;

export const proposals = [
  {
    docId: "g-acuerdo-8",
    document: "Acuerdo del 8 ene 2027.pdf",
    matter: "nebula",
    context: "J. O. M. 1184/2026 · México, CDMX",
    items: quotes.map(([title, day, basis, quote, page], i) => ({
      id: "p" + (i + 1),
      title,
      day,
      ...(i === 5 && { time: "11:00" }),
      type: i === 5 ? "Audiencia" : "Plazo procesal",
      basis:
        (basis
          ? "Calculado · " + basis
          : "Fecha señalada expresamente en el acuerdo") + " · México · CDMX",
      quote,
      page,
      /** The one with a date the reader must still decide on. */
      ...(i === 4 && { unchecked: true }),
    })),
  },
];

export const recalculations = [
  {
    id: "r-notificacion",
    type: "trigger",
    title: "Cambió la fecha de notificación",
    subtitle:
      "Altavista vs. Comercial Nébula · 3 plazos dependen de este disparador. Nada cambia hasta que apliques.",
    cause: {
      label: "Notificación del emplazamiento",
      from: "5 ene 2027",
      to: "7 ene 2027",
      source: "Cédula corregida.pdf",
      number: 1,
    },
    items: [
      {
        id: "a-contestacion",
        name: "Contestación de demanda",
        why: "Contestación en juicio mercantil · 15 días hábiles",
        current: "2027-01-28",
        next: "2027-02-02",
        result: "changes",
      },
      {
        id: "a-borrador",
        name: "Borrador de contestación para revisión interna",
        why: "5 días hábiles antes del término",
        current: "2027-01-20",
        next: "2027-01-25",
        result: "changes",
      },
      {
        id: "a-enviar",
        name: "Enviar borrador a Rodrigo Mendoza",
        why: "Editado a mano por Fernanda Rueda el 8 ene",
        current: "2027-01-21",
        next: "2027-01-21",
        result: "kept_manual",
      },
    ],
    note: "El nuevo cómputo excluye el 22 ene y el 1 feb (inhábiles). Al aplicar, los plazos recalculados quedan Sin confirmar y se avisa a Diego Ibarra y Luis Carranza.",
  },
  {
    id: "r-calendario",
    type: "calendar",
    title: "Cambió el calendario de días inhábiles",
    subtitle:
      "Poder Judicial de la Ciudad de México · 3 plazos se recorren. Nada cambia hasta que apliques.",
    cause: {
      label: "Nuevo día inhábil: mié 27 ene 2027",
      from: "Hábil",
      to: "Inhábil",
      source: "Acuerdo 11 ene · fuente",
    },
    items: [
      {
        id: "a-contestacion",
        name: "Contestación de demanda",
        why: "Altavista vs. Nébula · 15 días hábiles",
        current: "2027-01-28",
        next: "2027-01-29",
        result: "changes",
      },
      {
        id: "a-incidental",
        name: "Desahogo de vista incidental",
        why: "Altavista vs. Nébula · 3 días hábiles",
        current: "2027-01-27",
        next: "2027-01-28",
        result: "changes",
      },
      {
        id: "a-apelacion",
        name: "Apelación contra auto de 15 ene",
        why: "Altavista vs. Nébula · pasa del 1 feb (inhábil)",
        current: "2027-01-29",
        next: "2027-02-02",
        result: "changes",
      },
      {
        id: "a-borrador",
        name: "Borrador de contestación para revisión interna",
        why: "5 días hábiles antes del término",
        current: "2027-01-20",
        next: "2027-01-20",
        result: "same",
      },
    ],
    note: "Verificado el 12 ene 2027. Al aplicar, los 3 plazos que cambian quedan Propuestos (Sin confirmar) y se avisa a Diego Ibarra y Luis Carranza.",
  },
];

/** What the server answers when a rule of the forum can be applied. */
export const forumRules = [
  {
    matter: "nebula",
    trigger: "Notificación del emplazamiento",
    calendar:
      "Calendario del Poder Judicial de la CDMX 2027, verificado el 8 dic 2026.",
    rules: [
      {
        id: "mercantil-15",
        label: "Contestación en juicio mercantil · 15 días hábiles",
        source: "https://www.diputados.gob.mx/LeyesBiblio/pdf/CCom.pdf",
        results: {
          "2027-01-05": {
            day: "2027-01-28",
            note: "Surte efectos el 6 ene; cuenta desde el 7. Excluye sábados, domingos y el 22 ene.",
          },
        },
      },
      {
        id: "objecion-3",
        label: "Objeción de documentos de la demanda · 3 días hábiles",
        source: "https://www.diputados.gob.mx/LeyesBiblio/pdf/CCom.pdf",
        results: {},
      },
      {
        id: "revocacion-3",
        label: "Recurso de revocación · 3 días hábiles",
        source: "https://www.diputados.gob.mx/LeyesBiblio/pdf/CCom.pdf",
        results: {},
      },
    ],
  },
  {
    matter: "marca",
    trigger: "Notificación de la oposición",
    calendar: "",
    rules: [],
  },
];

const mine = [
  "plaza",
  "nebula",
  "amparo",
  "ortega-m",
  "nordhaven",
  "lumbre-m",
  "marca",
];
const sidebar = ["plaza", "nebula", "amparo", "lumbre-m", "ortega-m"];

const inbox = [1, 2, 3, 4].map((n) => ({
  id: "i" + n,
  type: "report",
  group: "review",
  values: { documento: "Informe " + n },
  targetId: "g-acuerdo",
  at: at("2027-01-12T09:00"),
}));

export const agendaPrefs = {
  ...firm,
  zone: mx,
  agendaFeed: "k7f3a1c8e5b29qd2",
  inbox: JSON.stringify(inbox),
  proposals: JSON.stringify(proposals),
  recalculations: JSON.stringify(recalculations),
  forumRules: JSON.stringify(forumRules),
};

const page = (n: number, ...texts: string[]): Sheet => ({
  page: n,
  blocks: texts.map((text) => ({ text: text.replaceAll("…", "") })),
});

/** The firm of the design with the agenda of page 06. */
export function agendaCanon(): Entity[] {
  const base = canon()
    .filter((d) => d.kind !== "task")
    .map((d): Entity => {
      if (d.kind !== "case" || !mine.includes(d.id)) return d;
      const place = sidebar.indexOf(d.id);
      return {
        ...d,
        team: [...new Set([MS, ...(d.team ?? [])])],
        ...(place >= 0 && { at: at("2027-01-12T11:00") - place }),
        ...(d.id === "nebula" && { tribunal: "Juzgado 12.º de lo Civil" }),
        ...(d.id === "marca" && { folio: "Oposición", venue: "EUIPO" }),
      };
    });
  const members = [MS, DI, FR, LC].map((name, i): Entity => ({
    id: "m" + (i + 1),
    kind: "member",
    name,
    tag: i ? "Editor" : "Propietario",
    email: i ? "m" + (i + 1) + "@ibarrasolis.mx" : firm.email,
    at: at("2026-12-01T09:00"),
  }));
  // Dated before what the Documentos frames list, so their first rows hold.
  const cited: [string, string, Sheet[]][] = [
    [
      "g-acuerdo",
      "Acuerdo de admisión 1184-2026.pdf",
      [
        page(1, "Se admite a trámite la demanda ordinaria mercantil."),
        page(3, contestacion.trace!.quote!.text),
      ],
    ],
    [
      "g-cedula",
      "Cédula de notificación 5 ene 2027.pdf",
      [
        page(
          1,
          "Cédula de notificación del emplazamiento, 5 de enero de 2027.",
        ),
      ],
    ],
    [
      "g-borrador",
      "Contestación de demanda (borrador).docx",
      [page(1, "Borrador de contestación a la demanda. Documento de ejemplo.")],
    ],
    [
      "g-acuerdo-8",
      "Acuerdo del 8 ene 2027.pdf",
      [1, 2, 3, 4].map((n) =>
        page(
          n,
          ...proposals[0]!.items
            .filter((i) => i.page === n)
            .map((i) => i.quote),
        ),
      ),
    ],
  ];
  const docs = cited.map(([id, name, sheets]): Entity => ({
    id,
    kind: "doc",
    name,
    matter: "nebula",
    text: sheets.flatMap((s) => s.blocks.map((b) => b.text)).join("\n"),
    sheets,
    at: at("2026-11-30T09:00"),
  }));
  return [...base, ...members, ...docs, ...rows.map(task)];
}

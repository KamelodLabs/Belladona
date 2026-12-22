import { day, fold, lines, type Item, type Message } from "./model";
import type { Job } from "./engine";
import type { Presentation } from "../../contracts";
const days = [
  "domingo",
  "lunes",
  "martes",
  "miercoles",
  "jueves",
  "viernes",
  "sabado",
];
const tokens = (s: string) => fold(s).match(/[a-z0-9]+/g) || [];
export function context(
  q: string,
  items: Item[],
  prior: string,
  attachments: string[],
) {
  const key = fold(q),
    words = new Set(tokens(q));
  const cases = items.filter((i) => i.kind === "case" && !i.trash);
  const attached = items.filter((i) => attachments.includes(i.id) && !i.trash);
  if (attachments.length)
    return {
      id:
        attached.length &&
        attached.every((i) => i.matter === attached[0].matter)
          ? attached[0].matter || ""
          : "",
      choices: [],
    };
  if (
    /todo el despacho|todos los expedientes|toda la firma|agenda general/.test(
      key,
    )
  )
    return { id: "", choices: [] };
  const ranked = cases
    .map((c) => {
      const client = items.find((i) => i.id === c.client);
      const docs = items.filter(
        (i) =>
          i.matter === c.id &&
          i.kind === "doc" &&
          !i.trash &&
          i.type !== "agent-report",
      );
      const titles = [
        c.name,
        c.folio,
        client?.name,
        ...docs.map((d) => d.name.replace(/\.[^.]+$/, "")),
      ].filter(Boolean) as string[];
      const score = Math.max(
        ...titles.map((s) =>
          key.includes(fold(s))
            ? 100
            : tokens(s).filter((w) => w.length >= 4 && words.has(w)).length *
              10,
        ),
      );
      return { id: c.id, score };
    })
    .sort((a, b) => b.score - a.score);
  const best = ranked[0]?.score;
  const choices = ranked.filter((x) => x.score === best).map((x) => x.id);
  if (best && choices.length === 1) return { id: choices[0], choices: [] };
  if (
    prior &&
    cases.some((c) => c.id === prior) &&
    (!best || choices.includes(prior))
  )
    return { id: prior, choices: [] };
  return { id: "", choices: best ? choices : [] };
}
export function objective(q: string, previous?: Message) {
  const s = fold(q);
  if (/^(no |como |¿como |que es |¿que es )/.test(s)) return false;
  return (
    (/\b(prepara|preparame|genera|generame|crea|creame|redacta|redactame|elabora|elaborame|entrega|entregame|haz|hazme|convierte|conviertelo|arma|dejame|exporta|guarda|necesito|quiero|produce|escribe|analiza|analizar|revisa|realiza|dame|pasalo|transforma|transformalo|prepares|generes|hagas)\b/.test(
      s,
    ) &&
      /informe|documento|resumen|reporte|borrador|memo|dictamen|escrito|tabla|cronologia|analisis|resoluciones|entregable|comparativ|plan de accion|contratos/.test(
        s,
      )) ||
    (!!previous &&
      /^(hazlo|adelante|procede|encargate|preparalo|si, hazlo|ahora en (un )?(pdf|word)|dejalo listo)/.test(
        s,
      ))
  );
}
export const localTime = (d: Date) =>
  day(0, d) +
  "T" +
  String(d.getHours()).padStart(2, "0") +
  ":" +
  String(d.getMinutes()).padStart(2, "0");
export function parseSchedule(raw: string, now = new Date()) {
  const s = fold(raw)
    .replace(/(\d+)\s*([ap])\.\s*m\./g, "$1$2m")
    .replace(/(?<!a las )(?<!:)\b(\d{1,2})\s*(am|pm)\b/g, "a las $1 $2");
  if (
    /^(cuando|cada vez que|en cuanto|al )/.test(s) &&
    /suba|subir|llegue|agregue|incorpore|reciba/.test(s) &&
    /documento|archivo/.test(s)
  )
    return { next: localTime(now), repeat: "Documento nuevo" };
  const weekday = days.findIndex((d) =>
    new RegExp("\\b" + d + "s?\\b").test(s),
  );
  const weekly =
    /todas las semanas|cada semana|semanal|cada (lunes|martes|miercoles|jueves|viernes|sabado|domingo)|los (lunes|martes|miercoles|jueves|viernes|sabados|domingos)/.test(
      s,
    );
  const daily =
    /cada (dia|manana|tarde|noche)|diari[oa]|todos los dias|todas las mananas/.test(
      s,
    );
  const work = /dias (habiles|laborables)|lunes a viernes/.test(s);
  const monthly = /todos los meses|cada mes|mensual|de cada mes/.test(s);
  const repeat = work
    ? "Laborables"
    : monthly
      ? "Mensual"
      : weekly
        ? "Semanal"
        : daily
          ? "Diaria"
          : "Una vez";
  const explicit =
    /\b(programa(me|lo|la)?|recuerdame|avisame|notificame|agendame|recordatorio|mandame|enviame|alertame)\b/.test(
      s,
    );
  const clock = s.match(
    /(?:a las? |a la |\b)(\d{1,2}):(\d\d)\s*(am|pm)?|(?:a las? |a la )(\d{1,2})\s*(am|pm)?\b/,
  );
  const delay = s.match(/\b(?:dentro de |en )(\d+) (minutos?|horas?|dias?)\b/);
  const iso = s.match(/\b(\d{4})-(\d\d)-(\d\d)\b/);
  const date = s.match(
    /\b(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?: de (\d{4}))?\b/,
  );
  if (
    /^(?:¿?como |no |cancel|paus|elimina|borra|deten|que tengo|¿que tengo)/.test(
      s,
    )
  )
    return;
  if (
    !explicit &&
    repeat === "Una vez" &&
    !(clock && /manana|hoy|proximo/.test(s) && /prepara|genera|entrega/.test(s))
  )
    return;
  if (
    !explicit &&
    /^(¿(?!puedes|podrias)|cuando|que |cuanto|se |el contrato)/.test(s)
  )
    return;
  if (
    !explicit &&
    !/^(cada |todos los |todas las )/.test(s) &&
    !/(revisa|informa|prepara|envi|manda|genera|recuerd|avisa|entrega|resume|haz|repite|recordar|notifica|quiero|necesito|program|alerta|analiza|actualiza|dame|muestra)/.test(
      s,
    )
  )
    return;
  const invalid = { next: "", repeat };
  if (delay) {
    const time = new Date(now);
    time.setMinutes(
      time.getMinutes() +
        Number(delay[1]) *
          (delay[2].startsWith("hora")
            ? 60
            : delay[2].startsWith("dia")
              ? 1440
              : 1),
    );
    return time > now ? { repeat, next: localTime(time) } : invalid;
  }
  if (
    !clock &&
    !iso &&
    !date &&
    weekday < 0 &&
    !/manana|hoy|esta tarde|esta noche/.test(s) &&
    repeat === "Una vez"
  )
    return invalid;
  let hour = Number(
    clock?.[1] ||
      clock?.[4] ||
      (/noche/.test(s) ? 20 : /tarde/.test(s) ? 17 : 9),
  );
  const minute = Number(clock?.[2] || 0),
    ampm = clock?.[3] || clock?.[5];
  if (hour > 23 || minute > 59) return invalid;
  if (hour < 12 && (ampm === "pm" || /de la (tarde|noche)/.test(s))) hour += 12;
  if (hour === 12 && ampm === "am") hour = 0;
  const t = new Date(now);
  t.setHours(hour, minute, 0, 0);
  const monthDay = Number(
    s.match(/(?:dia |el )(\d{1,2}) de cada mes/)?.[1] || 1,
  );
  if (iso || date) {
    const month = iso
      ? Number(iso[2]) - 1
      : "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre"
          .split(" ")
          .indexOf(date![2]);
    const dom = Number(iso?.[3] || date?.[1]);
    t.setFullYear(
      Number(iso?.[1] || date?.[3] || now.getFullYear()),
      month,
      dom,
    );
    if (t.getMonth() !== month || t.getDate() !== dom) return invalid;
    if (t <= now && !iso && !date?.[3]) t.setFullYear(t.getFullYear() + 1);
  } else if (monthly) {
    if (monthDay > 31 || monthDay < 1) return invalid;
    t.setDate(1);
    while (true) {
      const n = new Date(t);
      n.setDate(monthDay);
      if (n.getMonth() === t.getMonth() && n > now) {
        t.setTime(n.getTime());
        break;
      }
      t.setMonth(t.getMonth() + 1);
    }
  } else if (weekday >= 0 && !work) {
    t.setDate(t.getDate() + ((weekday - t.getDay() + 7) % 7));
    if (t <= now) t.setDate(t.getDate() + 7);
  } else if (/pasado manana/.test(s)) t.setDate(t.getDate() + 2);
  else if (
    /\bmanana\b/.test(s.replace(/(de la|cada|por la) manana/g, "")) ||
    (t <= now && !/hoy/.test(s))
  )
    t.setDate(t.getDate() + 1);
  if (work) while ([0, 6].includes(t.getDay())) t.setDate(t.getDate() + 1);
  return t > now ? { repeat, next: localTime(t) } : invalid;
}
export function nextRun(job: Job, now: Date) {
  if (job.seen) return job;
  const t = new Date(job.next);
  if (job.repeat === "Una vez" || !Number.isFinite(t.getTime()))
    return { ...job, paused: true };
  while (t <= now) {
    if (job.repeat === "Mensual") {
      const target = job.monthDay || t.getDate();
      t.setDate(1);
      t.setMonth(t.getMonth() + 1);
      t.setDate(
        Math.min(
          target,
          new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(),
        ),
      );
    } else t.setDate(t.getDate() + (job.repeat === "Semanal" ? 7 : 1));
    if (job.repeat === "Laborables")
      while ([6, 0].includes(t.getDay())) t.setDate(t.getDate() + 1);
  }
  return {
    ...job,
    next: localTime(t),
    monthDay: job.monthDay || new Date(job.next).getDate(),
  };
}
export type { Presentation };
export function presentation(input: unknown): Presentation | undefined {
  if (!input || typeof input !== "object") return;
  const x = input as Presentation;
  if (
    !["table", "checklist", "timeline"].includes(x.kind) ||
    typeof x.title !== "string" ||
    !Array.isArray(x.rows) ||
    !x.rows.length ||
    x.rows.length > 50
  )
    return;
  if (
    !x.rows.every(
      (r) =>
        Array.isArray(r) &&
        r.length > 0 &&
        r.length <= 6 &&
        r.every((v) => typeof v === "string" && v.length <= 1000),
    )
  )
    return;
  return { title: x.title.slice(0, 120), kind: x.kind, rows: x.rows };
}
export function visualize(q: string, docs: Item[]): Presentation | undefined {
  const s = fold(q);
  if (/tabla|compara|diferencias/.test(s)) {
    const rows = docs.map((d) => [
      d.name,
      ...["renov", "penal", "vigencia"].map((k) => {
        const parts = (d.text || "").split("\n");
        const i = parts.findIndex((l) => fold(l).includes(k));
        if (i < 0) return "Sin dato";
        return (
          parts[i].length < 25 && !/\d/.test(parts[i])
            ? parts[i + 1] || parts[i]
            : parts[i]
        ).slice(0, 500);
      }),
    ]);
    if (rows.length)
      return {
        kind: "table",
        title: "Cláusulas por documento",
        rows: [
          ["Documento", "Renovación", "Penalización", "Vigencia"],
          ...rows.slice(0, 30),
        ],
      };
  }
  if (/cronolog|linea de tiempo/.test(s)) {
    const rows = docs.flatMap((d) =>
      (d.text || "")
        .split("\n")
        .filter((l) => /\b\d{4}\b/.test(l))
        .map((l) => [d.name, l]),
    );
    if (rows.length)
      return {
        kind: "timeline",
        title: "Fechas documentadas",
        rows: rows.slice(0, 30),
      };
  }
  if (
    /checklist|lista de (verificacion|control)|pasos|plan de accion/.test(s)
  ) {
    const rows = docs.flatMap((d) =>
      (d.text || "")
        .split("\n")
        .filter(
          (l) =>
            l.length > 22 &&
            /deber|obliga|pagar|penaliza|aviso|falta|pendient|acuerda|cubrir|entregar/i.test(
              l,
            ),
        )
        .map((l) => ["Verificar · " + l, d.name]),
    );
    if (rows.length)
      return {
        kind: "checklist",
        title: "Puntos de revisión",
        rows: rows.slice(0, 30),
      };
  }
}
const unit = /(\d+)\s*(d[ií]as|meses|mes|a[ñn]os)\b/i;
const requested =
  /^(?:\W)*(cambia|cambiar|modifica|modificar|ajusta|ajustar|actualiza|actualizar|sustituye|reemplaza|extiende|reduce|amplia)\b/;
const generic = new Set([
  "cambia",
  "cambiar",
  "modifica",
  "ajusta",
  "actualiza",
  "plazo",
  "contrato",
  "documento",
  "sustituye",
  "reemplaza",
]);
/** A change the agent proposes to a document; the user accepts or rejects it. */
export type EditProposal = {
  docId: string;
  before: string;
  after: string;
  rationale: string;
};
/**
 * Proposes changing a duration to the one the question asks for, in the
 * passages of `docs` that talk about the same subject. Anything else is an
 * ordinary question, never an edit.
 */
export function proposeEdits(q: string, docs: Item[]): EditProposal[] {
  const wanted = q.match(unit);
  if (!wanted || !requested.test(fold(q))) return [];
  const words = tokens(q).filter((w) => w.length >= 5 && !generic.has(w));
  return docs
    .flatMap((d) => {
      const text = d.text ?? "";
      const best = lines(text)
        .map((line) => ({
          line,
          current: line.match(unit),
          score: words.filter((w) => fold(line).includes(w.slice(0, 5))).length,
        }))
        .filter(
          (x) =>
            x.score > 0 &&
            x.current &&
            fold(x.current[2]).slice(0, 3) === fold(wanted[2]).slice(0, 3) &&
            x.current[1] !== wanted[1],
        )
        .sort((a, b) => b.score - a.score)[0];
      if (!best?.current) return [];
      const before = best.current[0];
      const target = wanted[1] + " " + best.current[2];
      if (text.split(before).length !== 2) return [];
      return [
        {
          docId: d.id,
          before,
          after: target,
          rationale:
            "Plazo actual: " + before + ". Plazo solicitado: " + target + ".",
        },
      ];
    })
    .slice(0, 3);
}

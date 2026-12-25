/**
 * The firm record of the workspace. A workspace from before `Despacho` has
 * none: its members, guides, templates and flows become one, losing no text.
 */
import type { FirmData, Job as Row, Preferences, Rule } from "../../contracts";
import type { Job } from "../overview/engine";
import type { Item } from "../overview/model";

export const firmId = "firm";

const lines = (text = "") => text.split("\n").filter((l) => l.trim());

/** `clause | standard | fallback… | unacceptable`, one rule per line. */
function rules(text?: string): Rule[] {
  return lines(text).map((line, i) => {
    const [topic = "", ...positions] = line.split("|").map((s) => s.trim());
    const [standard = "", ...rest] = positions;
    const unacceptable = rest.pop() ?? "";
    const position = (text: string) => ({ text, why: "" });
    return {
      id: "r" + (i + 1),
      topic,
      about: "",
      standard: position(standard),
      fallbacks: rest.map(position),
      unacceptable: position(unacceptable),
      approver: "",
    };
  });
}

export function firmOf(items: Item[], prefs: Preferences): FirmData {
  const record = items.find((d) => d.id === firmId && d.kind === "firm");
  if (record?.kind === "firm" && record.data) return record.data;
  const of = (kind: string) => items.filter((d) => d.kind === kind && !d.trash);
  const members = of("member").map((m) => ({
    id: m.id,
    name: m.name,
    email: m.email ?? "",
    role:
      m.tag === "Propietario"
        ? ("admin" as const)
        : m.tag === "Editor"
          ? ("member" as const)
          : ("restricted" as const),
    external: false,
    billing: false,
    ceiling: 50,
    matters: 0,
    lastSeen: "",
    barriers: [],
    access: [],
  }));
  const owner = of("member").find((m) => m.tag === "Propietario");
  return {
    name: prefs.firm ?? "",
    taxId: "",
    phone: "",
    address: "",
    zone: "Ciudad de México (UTC−6)",
    retention: "10 años",
    language: "es-MX",
    autonomy: "ask",
    ownerId: owner?.id ?? "",
    members,
    invitations: [],
    playbooks: of("guide").map((g) => ({
      id: g.id,
      name: g.name,
      area: g.tag ?? "",
      party: g.owner ?? "",
      law: g.place ?? "",
      owner: owner?.id ?? "",
      version: 1,
      updated: "",
      publishedBy: "",
      tested: 0,
      rules: rules(g.text),
      deviations: [],
      proposals: [],
    })),
    templates: of("template").map((t) => ({
      id: t.id,
      name: t.name,
      type: "Documento",
      area: t.tag ?? "",
      law: "",
      languages: "ES",
      lastUsed: "",
      version: 1,
      body: t.text ?? "",
      questions: [],
    })),
    jobs: of("flow").map((f) => ({
      id: f.id,
      name: f.name,
      about: lines(f.text).join(". "),
      scope: "Todo el despacho",
      next: "Sin programar",
      paused: true,
      result: "Sin ejecuciones",
      tone: "quiet" as const,
    })),
    areas: [],
    rules: [],
    audit: [],
  };
}

/**
 * Who is using this browser. The local demo has no sign-in, so a session with
 * no member id and the owner role is the owner; the server takes the person
 * from its own session.
 */
export const sessionOf = (data: FirmData, prefs: Preferences) => ({
  ...prefs,
  memberId:
    prefs.memberId ?? (prefs.role === "Propietario" ? data.ownerId : undefined),
});

const at = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The scheduled work a person asked the agent for, as Programado lists it. */
export const chatJobRows = (
  jobs: Job[],
  matterName: (id: string) => string | undefined,
): Row[] =>
  jobs.map((j) => {
    const next = new Date(j.next);
    return {
      id: j.id,
      name: j.goal,
      about: j.repeat + " · pedida al agente",
      scope: matterName(j.matter) ?? "Todo el despacho",
      next: Number.isNaN(next.getTime())
        ? j.next
        : at
            .format(next)
            .replace(/\./g, "")
            .replace(/ 0(?=\d:)/, " "),
      paused: !!j.paused,
      result: j.ran ? "Última: " + j.ran : "Sin ejecuciones",
      tone: "quiet",
    };
  });

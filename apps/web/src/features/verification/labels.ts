// The words of a citation: its tag, where it sits and what each check found.
import type { Citation, MachineChecks } from "../../contracts";

export function fileTag(citation: Citation | undefined, name: string) {
  const source = citation?.source;
  if (source?.type === "authority")
    return source.kind === "judgment" ? "SENT" : "LEY";
  return /\.(\w{2,5})$/.exec(name)?.[1].toUpperCase() ?? "DOC";
}

/** `Intl` throws on what it cannot read; the raw value is shown instead. */
const orRaw = (value: string, format: () => string | undefined) => {
  try {
    return format() ?? value;
  } catch {
    return value;
  }
};

const day = (value: string) =>
  orRaw(value, () =>
    new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(value + "T00:00:00Z")),
  );

/** `Página 7 · Cláusula Décima Segunda`, or the version that was cited. */
export function place(
  citation: Citation | undefined,
  version: number,
  pages?: number,
) {
  const source = citation?.source;
  if (source?.type === "authority")
    return (
      source.locator ??
      [source.publisher, source.published && day(source.published)]
        .filter(Boolean)
        .join(" · ")
    );
  return (
    [
      source?.page && "Página " + source.page + (pages ? " de " + pages : ""),
      source?.clause,
    ]
      .filter(Boolean)
      .join(" · ") || "Versión citada · " + version
  );
}

/** The short form a phone prints beside the number: `Contrato, pág. 7`. */
export function shortSource(citation: Citation, name: string, version = 1) {
  const { source } = citation;
  if (source.type === "authority") return source.title;
  const short = name.split(/[\s.]/)[0];
  if (source.page) return short + ", pág. " + source.page;
  return source.clause ?? (version > 1 ? short + " v" + version : short);
}

/** The line above the quote: its language, or the words that lead into it. */
export function contextOf(citation: Citation, text = "") {
  const { quote = "", language } = citation;
  if (!language.startsWith("es")) {
    const name = orRaw(language, () =>
      new Intl.DisplayNames("es", { type: "language" }).of(language),
    );
    return "Cita en el idioma original (" + name + ")";
  }
  const at = quote ? text.indexOf(quote) : -1;
  if (at <= 0) return "";
  const lines = text.slice(0, at).split("\n");
  const line = (lines.findLast((l) => l.trim()) ?? "").trim();
  // Starting mid-sentence, it says something came before.
  if (line.length <= 48) return /^\p{Ll}/u.test(line) ? "…" + line : line;
  return "…" + line.slice(line.indexOf(" ", line.length - 48) + 1);
}

const names = {
  origin: "Origen",
  verbatim: "Cita textual",
  support: "Respaldo",
  currency: "Vigencia",
} as const;

export function checkRows(
  checks: MachineChecks,
  authority = false,
): {
  key: keyof typeof names;
  name: string;
  result: MachineChecks["origin"]["result"];
  value: string;
}[] {
  const { asOf } = checks.currency;
  const words = {
    origin: {
      passed: authority
        ? "Fuente legal consultada"
        : "Documento del expediente",
      failed: "Sin fuente",
    },
    verbatim: { passed: "Coincide", failed: "No coincide" },
    support: {
      passed: "El pasaje respalda la afirmación",
      failed: "No lo respalda",
    },
    currency: {
      passed: asOf ? "Vigente al " + day(asOf) : "Vigente",
      failed: "No vigente",
    },
  };
  return (Object.keys(names) as (keyof typeof names)[]).map((key) => {
    const { result, note } = checks[key];
    const base =
      result === "partial"
        ? "Parcial"
        : result === "not_checked"
          ? "Sin comprobar"
          : words[key][result];
    return {
      key,
      name: names[key],
      result,
      value: note ? base + ": " + note : base,
    };
  });
}

/**
 * Coverage as sample data (not legal advice). The server publishes the real
 * table; nothing here computes a date.
 */
export type Cover = "full" | "partial" | "none";
export type Jurisdiction = {
  id: string;
  name: string;
  meta: string;
  language: string;
  currency: string;
  zone: string;
  /** Calendar, deadline rules, citation style, professional secrecy. */
  cover: [Cover, string][];
  holidays: [date: string, what: string][];
  forums: [forum: string, version: string, origin: string][];
  citation: string[];
  secrecy: string;
};

const cover = (spec: string, dates: string[]): [Cover, string][] =>
  [...spec].map((c, i) => [
    c === "f" ? "full" : c === "p" ? "partial" : "none",
    dates[i]!,
  ]);
const none = ["no se calcula", "no se agrega leyenda"];
const place = (
  id: string,
  name: string,
  language: string,
  currency: string,
  zone: string,
  marks: string,
  dates: string[],
): Jurisdiction => ({
  id,
  name,
  meta: `${language} · ${currency} · ${zone}`,
  language,
  currency,
  zone,
  cover: cover(marks, dates),
  holidays: [],
  forums: [],
  citation: [],
  secrecy: "",
});
const on = (d: string) => "verificado el " + d;

export const jurisdictions: Jurisdiction[] = [
  {
    ...place(
      "cdmx",
      "México · Ciudad de México",
      "Español",
      "MXN",
      "UTC−6",
      "fpff",
      [on("8 dic 2026"), on("8 dic 2026"), on("2 nov 2026"), on("2 nov 2026")],
    ),
    holidays: [
      ["22 ene 2027", "Suspensión de labores"],
      ["1 feb 2027", "Descanso conmemorativo"],
      ["15 mar 2027", "Descanso conmemorativo"],
      ["25 y 26 mar 2027", "Suspensión de labores"],
      ["5 may 2027", "Suspensión de labores"],
    ],
    forums: [
      [
        "Juzgados civiles · juicio ordinario mercantil",
        "v4",
        "Galeeuz · verificado 8 dic 2026",
      ],
      [
        "Juzgados civiles · juicio oral mercantil",
        "v2",
        "Galeeuz · verificado 8 dic 2026",
      ],
      [
        "Juzgados de arrendamiento",
        "v3",
        "Propia del despacho · M. Solís, 2 nov",
      ],
      ["Justicia laboral local", "—", ""],
    ],
    citation: [
      "Código Civil para el Distrito Federal, artículo [número], fracción [número].",
      "Contrato de arrendamiento Plaza Reforma, cláusula Décima Primera, pág. 7.",
    ],
    secrecy:
      "Confidencial. Comunicación entre abogado y cliente protegida por el secreto profesional. No reenviar sin autorización.",
  },
  place("mx", "México · federal", "Español", "MXN", "UTC−6", "ffff", [
    on("8 dic 2026"),
    on("10 dic 2026"),
    on("2 nov 2026"),
    on("2 nov 2026"),
  ]),
  place("es", "España", "Español", "EUR", "UTC+1", "fpff", [
    on("15 nov 2026"),
    on("15 nov 2026"),
    on("4 oct 2026"),
    on("4 oct 2026"),
  ]),
  place("co", "Colombia", "Español", "COP", "UTC−5", "fppf", [
    on("1 dic 2026"),
    on("1 dic 2026"),
    on("20 sep 2026"),
    on("20 sep 2026"),
  ]),
  place("ew", "Inglaterra y Gales", "Inglés", "GBP", "UTC+0", "fpfn", [
    on("5 ene 2027"),
    on("5 ene 2027"),
    on("5 ene 2027"),
    none[1]!,
  ]),
  place(
    "eu",
    "Unión Europea · EUIPO",
    "Inglés, español",
    "EUR",
    "UTC+1",
    "fnpn",
    [on("12 nov 2026"), none[0]!, on("12 nov 2026"), none[0]!],
  ),
  place(
    "fr",
    "Francia · sede arbitral",
    "Francés, inglés",
    "EUR",
    "UTC+1",
    "fnpp",
    [on("3 dic 2026"), none[0]!, on("3 dic 2026"), on("3 dic 2026")],
  ),
];

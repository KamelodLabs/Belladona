/** Example data of the frames, not real accounts: the week of 11 January 2027. */
import type { Breakdown, UsageData } from "./model";

const at = (iso: string) => Date.parse(iso + "-06:00");
const weeks = (values: number[]) =>
  ["12-07", "12-14", "12-21", "12-28", "01-04"]
    .slice(0, values.length)
    .map((day, i) => ({
      startedAt: at(`${i > 3 ? 2027 : 2026}-${day}T09:00:00`),
      used: values[i]!,
    }));
const byKind = ([a, b, c, d, e]: number[]): Breakdown["byKind"] => ({
  table_review: a!,
  agent: b!,
  drafting: c!,
  scheduled: d!,
  document_processing: e!,
});

export const usageCanon = (): UsageData => ({
  planId: "esencial",
  cadence: "monthly",
  zone: "America/Mexico_City",
  week: {
    startedAt: at("2027-01-11T09:00:00"),
    resetsAt: at("2027-01-18T09:00:00"),
  },
  used: 62,
  members: { ms: 18, di: 9, fr: 27, lc: 8 },
  workspace: {
    byKind: byKind([24, 21, 8, 4, 5]),
    byMatter: [],
    weeks: weeks([48, 71, 22, 15, 88]),
  },
  own: {
    byKind: byKind([1, 5, 1, 0, 1]),
    byMatter: [
      { name: "Arrendamiento Plaza Reforma", percent: 4 },
      { name: "Arbitraje CCI 27114/2026", percent: 3 },
      { name: "Sin expediente", percent: 1 },
    ],
    weeks: weeks([6, 9, 4, 3, 12]),
  },
  allocation: {
    period: "2026-12",
    rows: (
      [
        ["Arrendamiento Plaza Reforma", "Grupo Altavista, S.A. de C.V.", 34],
        ["Arbitraje CCI 27114/2026", "Grupo Altavista, S.A. de C.V.", 27],
        ["Altavista vs. Comercial Nébula", "Grupo Altavista, S.A. de C.V.", 14],
        ["Servicios Lumbre", "Servicios Lumbre", 11],
        ["Amparo indirecto 412/2026", "Manufacturas Orión", 8],
        ["Sin expediente", "—", 6],
      ] as const
    ).map(([matter, client, percent]) => ({ matter, client, percent })),
  },
  billing: { state: "active", nextCharge: "2027-02-01" },
  card: { brand: "Visa", last4: "4821", expires: "09/2029" },
  receiptsEmail: "facturacion@ibarrasolis.mx",
  receipts: (
    [
      ["2027-01-01", "enero"],
      ["2026-12-01", "diciembre"],
      ["2026-11-01", "noviembre"],
      ["2026-10-01", "octubre"],
    ] as const
  ).map(([day, name]) => ({
    id: "sub-" + day,
    day,
    concept: "subscription",
    label: "Plan Esencial · " + name,
    detail: "Suscripción mensual",
    total: 100,
  })),
  resets: [],
});

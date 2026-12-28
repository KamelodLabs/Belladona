/**
 * Every price, limit and threshold of the plan. The server sends these; this
 * object is its local stand-in. No component writes any of them.
 */
export const pricing = {
  plans: [
    {
      id: "esencial",
      name: "Esencial",
      monthly: 100,
      annual: 1000,
      reset: 45,
      multiplier: 1,
      guidance:
        "Pensado para 1 a 5 personas. Cerca de 5 revisiones grandes por semana.",
    },
    {
      id: "profesional",
      name: "Profesional",
      monthly: 250,
      annual: 2500,
      reset: 110,
      multiplier: 3,
      guidance:
        "Pensado para 6 a 15 personas. Cerca de 16 revisiones grandes por semana.",
    },
    {
      id: "intensivo",
      name: "Intensivo",
      monthly: 600,
      annual: 6000,
      reset: 270,
      multiplier: 8,
      guidance:
        "Para equipos grandes o revisión masiva. Cerca de 42 revisiones grandes por semana.",
    },
  ],
  /** Percent of the weekly limit at which each notice starts. */
  notice: 75,
  warning: 90,
  limit: 100,
  /** A paid reset is offered from here. */
  resetFrom: 90,
  maxResetsPerMonth: 4,
  defaultCeiling: 50,
  /** Work that takes at least this share is confirmed before it starts. */
  estimateFrom: 10,
  annualFreeMonths: 2,
  weekDays: 7,
};
export type Plan = (typeof pricing.plans)[number];

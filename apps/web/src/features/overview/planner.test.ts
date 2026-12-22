import { test, expect } from "vitest";
import {
  context,
  objective,
  parseSchedule,
  presentation,
  proposeEdits,
  visualize,
} from "./planner";
import { seed, row } from "./model";
const now = new Date("2026-06-05T15:00");
test("días, horas y recurrencias locales", () => {
  expect(parseSchedule("Cada lunes a las 9 revisa mis plazos", now)).toEqual({
    next: "2026-06-08T09:00",
    repeat: "Semanal",
  });
  expect(parseSchedule("Recuérdame mañana a las 5 pm revisar", now)?.next).toBe(
    "2026-06-06T17:00",
  );
  expect(parseSchedule("Todos los días hábiles a las 08:15", now)?.next).toBe(
    "2026-06-08T08:15",
  );
  expect(parseSchedule("Avísame en 30 minutos", now)?.next).toBe(
    "2026-06-05T15:30",
  );
  expect(parseSchedule("Programa el 15 de junio a las 10", now)?.next).toBe(
    "2026-06-15T10:00",
  );
  expect(parseSchedule("Avísame el 31 de febrero a las 11", now)?.next).toBe(
    "",
  );
  expect(
    parseSchedule("¿El contrato se renueva cada mes?", now),
  ).toBeUndefined();
});
test("intención y contexto por turno", () => {
  const items = seed().items;
  expect(context("¿Cómo se renueva el contrato?", items, "", []).id).toBe(
    "exp0",
  );
  expect(context("¿Y el plazo?", items, "exp0", []).id).toBe("exp0");
  expect(context("¿Y la sucesión intestamentaria?", items, "exp0", []).id).toBe(
    "exp1",
  );
  expect(context("¿Y el plazo?", items, "exp0", ["doc1"]).id).toBe("exp1");
  expect(
    context("Contrato", items.concat(row("case", "Contrato privado")), "", [])
      .choices,
  ).toHaveLength(2);
  expect(objective("Ahora conviértelo en un informe")).toBe(true);
  expect(objective("¿Cómo preparo un informe?")).toBe(false);
});
test("solo admite componentes declarativos acotados", () => {
  expect(
    presentation({ kind: "html", title: "a", rows: [["b"]] }),
  ).toBeUndefined();
  expect(
    presentation({ kind: "table", title: "a", rows: [[{}]] }),
  ).toBeUndefined();
  expect(
    visualize(
      "Compara en tabla",
      seed().items.filter((d) => d.kind === "doc"),
    )?.rows[1].join(" "),
  ).toContain("30 días");
});
test("las consultas sobre frecuencia no crean programaciones", () => {
  expect(parseSchedule("El pago vence todos los meses", now)).toBeUndefined();
  expect(parseSchedule("¿Cuánto cuesta cada mes?", now)).toBeUndefined();
  expect(parseSchedule("Avísame mañana 8pm", now)?.next).toBe(
    "2026-06-06T20:00",
  );
  expect(
    parseSchedule("Cada lunes a las 8:15 pm revisa la agenda", now)?.next,
  ).toBe("2026-06-08T20:15");
});
test("propone un cambio de plazo solo donde el documento lo contiene", () => {
  const docs = seed().items.filter((d) => d.kind === "doc");
  const [edit, ...rest] = proposeEdits(
    "Cambia el aviso de renovación a 60 días",
    docs,
  );
  expect(rest).toEqual([]);
  expect(edit).toMatchObject({
    docId: "doc0",
    before: "30 días",
    after: "60 días",
  });
  expect(edit.rationale).toContain("30 días");
  expect(proposeEdits("¿Cuál es el aviso de renovación?", docs)).toEqual([]);
  expect(proposeEdits("Cambia el aviso a 30 días", docs)).toEqual([]);
  expect(proposeEdits("Cambia la jurisdicción a 60 días", docs)).toEqual([]);
});

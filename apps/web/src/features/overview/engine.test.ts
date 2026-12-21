import { expect, test, vi } from "vitest";
import { advance, infer, mcp, report } from "./engine";
import { row } from "./model";
const job = {
  id: "a",
  goal: "Agenda",
  matter: "",
  ids: [],
  next: "2026-01-01T10:15",
  repeat: "Diaria",
};
test("recupera una ejecución atrasada sin repetir toda la cola", () => {
  const now = new Date("2026-01-21T11:00");
  expect(advance(job, now).next).toBe("2026-01-22T10:15");
  expect(advance({ ...job, repeat: "Semanal" }, now).next).toBe(
    "2026-01-22T10:15",
  );
  expect(advance({ ...job, repeat: "Una vez" }, now).paused).toBe(true);
});
test("el informe de agenda omite tareas cerradas y contenido documental", () => {
  const result = report(
    "Agenda",
    [row("doc", "Contrato", { text: "Cláusula de renovación" })],
    [
      row("task", "Audiencia", {
        status: "Pendiente",
        date: "2026-01-25T09:00",
      }),
      row("task", "Archivada", { status: "Hecha" }),
    ],
    [],
  );
  expect(result).toContain("Audiencia");
  expect(result).not.toMatch(/Archivada|Contrato|Cláusula/);
});
test("las herramientas se descubren solo en el servicio de la plataforma", async () => {
  const request = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(null, { status: 403 }));
  try {
    await expect(mcp()).rejects.toThrow("integración");
    expect(request).toHaveBeenCalledWith(
      "/api/agent/tools",
      expect.objectContaining({
        redirect: "error",
        credentials: "same-origin",
      }),
    );
  } finally {
    request.mockRestore();
  }
});

test.each([
  ["F1", "Cláusula reservada", false],
  ["F2", "Cláusula reservada", true],
  ["F1", "Texto inventado", true],
  ["F1", "Texto repetido", true],
  ["F1", "Texto fuera del límite", true],
] as const)(
  "rechaza citas sin evidencia única entregada %s %s",
  async (source, quote, consulted) => {
    const request = vi.spyOn(globalThis, "fetch");
    if (consulted)
      request.mockResolvedValueOnce(
        Response.json({
          message: { tool_calls: [{ function: { name: "documentos" } }] },
        }),
      );
    request.mockResolvedValueOnce(
      Response.json({
        message: {
          content: JSON.stringify({ answer: "Resultado", source, quote }),
        },
      }),
    );
    try {
      const doc = row("doc", "Contrato", {
        text:
          "Cláusula reservada. Texto repetido. Texto repetido." +
          " ".repeat(50000) +
          "Texto fuera del límite",
      });
      const reply = await infer(
        "Revisar",
        [doc],
        [],
        [],
        [],
        new AbortController().signal,
        () => {},
      );
      expect(reply.a).toBe("Resultado");
      expect(reply.source).toBeUndefined();
    } finally {
      request.mockRestore();
    }
  },
);

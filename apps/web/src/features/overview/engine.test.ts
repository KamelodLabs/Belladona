import { expect, test } from "vitest";
import { advance, mcp, report } from "./engine";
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
test("el cliente MCP limita direcciones y rechaza credenciales", async () => {
  for (const url of [
    "https://example.org",
    "http://usuario@localhost:3001",
    "http://127.0.0.1/mcp?secret=demo",
  ]) {
    await expect(mcp(url)).rejects.toThrow("servidor local");
  }
});

import { describe, expect, it } from "vitest";
import { filterCommands, type Command } from "./command-palette";

const run = () => {};
const commands: Command[] = [
  { id: "bold", label: "Negrita", group: "Formato", run },
  { id: "comment", label: "Comentar selección", group: "Revisar", run },
  { id: "track", label: "Registrar cambios", group: "Revisar", run },
  { id: "word", label: "Guardar en Word", group: "Entrega", run },
  {
    id: "pdf",
    label: "Imprimir / PDF",
    group: "Entrega",
    keywords: "exportar",
    run,
  },
  {
    id: "off",
    label: "Proponer cambio",
    group: "Revisar",
    run,
    disabled: true,
  },
];

const ids = (q: string) => filterCommands(commands, q).map((c) => c.id);

describe("paleta de comandos", () => {
  it("sin consulta lista todo lo disponible y oculta lo deshabilitado", () => {
    expect(ids("")).toEqual(["bold", "comment", "track", "word", "pdf"]);
  });
  it("ignora mayúsculas y acentos", () => {
    expect(ids("SELECCION")).toEqual(["comment"]);
    expect(ids("cláusula")).toEqual([]);
  });
  it("exige todas las palabras en cualquier orden", () => {
    expect(ids("cambios registrar")).toEqual(["track"]);
  });
  it("busca también en grupo y palabras clave", () => {
    expect(ids("entrega")).toEqual(["word", "pdf"]);
    expect(ids("exportar")).toEqual(["pdf"]);
  });
  it("prioriza las coincidencias al inicio de la etiqueta", () => {
    const list: Command[] = [
      { id: "a", label: "Guardar cambios", group: "Documento", run },
      { id: "b", label: "Cambiar tema", group: "Documento", run },
    ];
    expect(filterCommands(list, "cambi").map((c) => c.id)).toEqual(["b", "a"]);
  });
});

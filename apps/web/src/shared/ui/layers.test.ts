import { expect, test } from "vitest";
import { layerRules, onLayerExit, type Exit, type Layer } from "./layers";

const exits: Exit[] = [
  "escape",
  "outside",
  "close",
  "cancel",
  "choose",
  "tab",
  "drag",
  "timeout",
];

// Components spec, "Layer rules" (frame gwdXc): C closes, ? asks first, - ignores.
// layer     exits in the order above        focus when it closes
const table: [Layer, string, string][] = [
  ["popover", "C C C - - - - -", "trigger"],
  ["menu", "C C - - C C - -", "trigger"],
  ["dialog", "C C C C - - - -", "trigger"],
  ["panel", "C - C - - - - -", "origin"],
  ["sheet", "C C C C - - C -", "trigger"],
  ["toast", "C - C - - - - C", "stays"],
];
// With unsaved input or a pending charge.
const dirty: [Layer, string][] = [
  ["dialog", "? ? ? C - - - -"],
  ["sheet", "? ? ? C - - ? -"],
];
const marks = { close: "C", confirm: "?", ignore: "-" };
const row = (layer: Layer, unsaved: boolean) =>
  exits.map((exit) => marks[onLayerExit(layer, exit, unsaved)]).join(" ");

test.each(table)("%s closes as the table says", (layer, expected, focus) => {
  expect(row(layer, false)).toBe(expected);
  expect(layerRules[layer].focus).toBe(focus);
});

test.each(dirty)("%s with unsaved input asks first", (layer, expected) => {
  expect(row(layer, true)).toBe(expected);
});

test("only dialogs and sheets lock the page behind", () => {
  expect(
    Object.entries(layerRules)
      .filter(([, rule]) => rule.locks)
      .map(([layer]) => layer),
  ).toEqual(["dialog", "sheet"]);
});

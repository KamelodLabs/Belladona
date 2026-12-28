/**
 * The one source for how every overlay closes (components spec, "Layer
 * rules"). "Esc closes only the top layer" is the browser's own close-request
 * stack for dialogs and popovers.
 */
export type Layer = "popover" | "menu" | "dialog" | "panel" | "sheet" | "toast";
export type Exit =
  | "escape"
  | "outside"
  | "close"
  | "cancel"
  | "choose"
  | "tab"
  | "drag"
  | "timeout";

export const layerRules: Record<
  Layer,
  { exits: Exit[]; focus: "trigger" | "origin" | "stays"; locks: boolean }
> = {
  popover: {
    exits: ["escape", "outside", "close"],
    focus: "trigger",
    locks: false,
  },
  menu: {
    exits: ["escape", "outside", "choose", "tab"],
    focus: "trigger",
    locks: false,
  },
  dialog: {
    exits: ["escape", "outside", "close", "cancel"],
    focus: "trigger",
    locks: true,
  },
  panel: { exits: ["escape", "close"], focus: "origin", locks: false },
  sheet: {
    exits: ["escape", "outside", "close", "cancel", "drag"],
    focus: "trigger",
    locks: true,
  },
  toast: {
    exits: ["escape", "close", "timeout"],
    focus: "stays",
    locks: false,
  },
};

export function onLayerExit(layer: Layer, exit: Exit, unsaved = false) {
  if (!layerRules[layer].exits.includes(exit)) return "ignore";
  // "Cancelar" is already the person saying so.
  return unsaved && layerRules[layer].locks && exit !== "cancel"
    ? "confirm"
    : "close";
}

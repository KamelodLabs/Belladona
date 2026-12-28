import { expect, test } from "vitest";
import { globalKey, keyLabel } from "./keys";

const press = (code: string, extra: object = {}, field = false) =>
  globalKey({
    code,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    target: { closest: () => (field ? {} : null) },
    ...extra,
  } as unknown as KeyboardEvent);

test.each([
  ["KeyN", "conversation"],
  ["KeyU", "upload"],
  ["KeyP", "deadline"],
])("Alt %s is %s, and nothing inside a field", (code, action) => {
  expect(press(code, { altKey: true })).toBe(action);
  expect(press(code, { altKey: true }, true)).toBeUndefined();
  // AltGr writes characters.
  expect(press(code, { altKey: true, ctrlKey: true })).toBeUndefined();
});

test("Ctrl K and ⌘ K open the palette, also from a field", () => {
  expect(press("KeyK", { ctrlKey: true }, true)).toBe("palette");
  expect(press("KeyK", { metaKey: true })).toBe("palette");
  expect(press("KeyK")).toBeUndefined();
});

test("a Mac reads its own modifiers", () => {
  expect(keyLabel("Ctrl K", true)).toBe("⌘ K");
  expect(keyLabel("Alt N", true)).toBe("⌥ N");
  expect(keyLabel("Ctrl K", false)).toBe("Ctrl K");
});

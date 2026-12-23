import { expect, test } from "vitest";
import { keepsDate } from "./model";

test("labelling a record, or taking the label back, is not a new version", () => {
  expect(keepsDate({ tags: ["x"] })).toBe(true);
  expect(keepsDate({ tags: ["x"], name: "y" })).toBe(false);
  expect(keepsDate({})).toBe(false);
});

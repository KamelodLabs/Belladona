import { expect, test } from "vitest";
import { isEntity } from "../../contracts";
import { marksOf, toggled } from "./marks";

const key = "compare:a:0:b:1";

test("a mark is one record per member and comparison", () => {
  const first = toggled([], "ms", key, "change1", "m");
  expect(isEntity(first)).toBe(true);
  expect(marksOf([first], "ms", key)).toEqual(["change1"]);
  // Another member, or another pair of versions, sees nothing of it.
  expect(marksOf([first], "other", key)).toEqual([]);
  expect(marksOf([first], "ms", "compare:a:1:b:1")).toEqual([]);
  const second = toggled([first], "ms", key, "change2", "m");
  expect(second.id).toBe(first.id);
  expect(marksOf([second], "ms", key)).toEqual(["change1", "change2"]);
  expect(marksOf([toggled([second], "ms", key, "change1")], "ms", key)).toEqual(
    ["change2"],
  );
});

import { expect, test } from "vitest";
import { fromFirm } from "./playbooks";

test("a review of a firm playbook records the version and party it ran with", () => {
  const rule = { topic: "Preaviso", standard: { text: "", why: "" } };
  const book = {
    id: "pb",
    name: "Arrendamiento",
    party: "Arrendatario",
    version: 6,
    rules: [rule],
  };
  const [made, ...rest] = fromFirm([
    book,
    { ...book, id: "borrador", version: 0 },
    { ...book, id: "vacio", rules: [] },
  ] as never);
  expect(rest).toEqual([]);
  expect(made).toMatchObject({ version: 6, party: "Arrendatario" });
  expect(made!.columns).toEqual([["Preaviso", "text", "Preaviso"]]);
});

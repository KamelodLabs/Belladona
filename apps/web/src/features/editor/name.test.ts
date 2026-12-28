import { expect, it } from "vitest";
import { downloadName } from "./name";

it("makes a file name out of a title", () => {
  expect(downloadName("Addendum 2026.docx")).toBe("Addendum 2026");
  expect(downloadName('../a\\b:c*d?"<e>|f\u0007')).toBe("a b c d e f");
  expect(downloadName("...")).toBe("documento");
});

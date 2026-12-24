import { expect, test } from "vitest";
import { csv } from "./csv";

test("a cell that looks like a formula stays text", () => {
  expect(csv([["=cmd()", 'a "b"', "@x"]])).toBe(`"'=cmd()","a ""b""","'@x"`);
});

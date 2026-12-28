import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Citation } from "../../contracts";
import { canVerify, change, VerifyButton } from "./human";
import { accepts, review } from "./rules";

const passed = { result: "passed" } as const;
const citation: Citation = {
  id: "c1",
  number: 1,
  source: { type: "document", docId: "d", version: 1 },
  quote: "tres meses de renta",
  language: "es",
  location: "located",
  checks: {
    origin: passed,
    verbatim: passed,
    support: passed,
    currency: passed,
    at: 0,
  },
  human: { state: "unverified" },
};
const member = { type: "member", id: "m1" } as const;
const lost: Citation = { ...citation, location: "not_located" };

describe("a passage that was not found cannot become Verificada", () => {
  const onReview = vi.fn();
  const reviewer = { by: "m1", name: () => "Ana", onReview };

  it("by the rule, with or without a note", () => {
    expect(review(lost, "verified", member, 1)).toBeUndefined();
    expect(review(lost, "verified", member, 1, "lo leí")).toBeUndefined();
    expect(
      review(citation, "verified", member, 1, undefined, false),
    ).toBeUndefined();
  });

  it("by the menu or the button", () => {
    for (const [value, found] of [
      [lost, true],
      [citation, false],
    ] as const) {
      expect(canVerify(value, reviewer, found)).toBe(false);
      change(value, "verified", reviewer, found);
      expect(
        renderToStaticMarkup(
          <VerifyButton citation={value} reviewer={reviewer} found={found} />,
        ),
      ).toBe("");
    }
    expect(onReview).not.toHaveBeenCalled();
  });

  it("by a state handed straight to be saved", () => {
    const human = { state: "verified", by: "m1", at: 1 } as const;
    expect(accepts(citation, human, false)).toBe(false);
    expect(accepts(lost, human, true)).toBe(false);
    expect(accepts(citation, human, true)).toBe(true);
    expect(accepts(lost, { state: "unverified" }, false)).toBe(true);
  });
});

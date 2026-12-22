import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Citation } from "../../contracts";
import { HumanChip } from "./human";
import { memberId, memberName, reviewEvent } from "./rules";

const members = [{ id: "m7", name: "Ana Torres", email: "ana@example.test" }];
const me = { name: "Ana Torres", email: "ana@example.test" };

describe("who reviewed a citation", () => {
  it("is recorded as a stable member id, not a display name", () => {
    expect(memberId({ ...me, name: "Ana T." }, members)).toBe("m7");
    expect(memberId({ name: "Solo", email: "" }, members)).toBe("self");
  });

  it("gets a name only when shown", () => {
    expect(memberName("m7", me, members)).toBe("Ana Torres");
    expect(memberName("self", { name: "Solo" }, members)).toBe("Solo");
    expect(memberName("gone", me, members)).toBe("Miembro");
    const html = renderToStaticMarkup(
      <HumanChip
        citation={
          {
            checks: {},
            human: { state: "problem", by: "m7", at: 0 },
          } as unknown as Citation
        }
        reviewer={{ by: "m7", name: () => "Ana Torres" }}
      />,
    );
    expect(html).toContain("Ana Torres ·");
    expect(html).not.toContain("m7");
    expect(html).not.toContain("<button");
  });

  it("leaves a line of activity for each change", () => {
    expect(
      reviewEvent({ number: 2 } as Citation, {
        state: "verified",
        by: "m7",
        at: 1,
      }),
    ).toBe("Cita 2 marcada: Verificada");
    expect(
      reviewEvent({ number: 1 } as Citation, { state: "unverified" }),
    ).toBe("Cita 1 marcada: Sin verificar");
  });
});

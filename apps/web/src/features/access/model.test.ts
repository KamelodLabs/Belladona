import { afterEach, describe, expect, test, vi } from "vitest";
import nextConfig from "../../../next.config";
import {
  cardOutcome,
  checkCode,
  firstUseChanges,
  invitationState,
  inviteRoles,
  isEmail,
  parseCode,
  payment,
  safeReturn,
  signupGate,
  workEmailError,
} from "./model";
import { signedIn, signIn, signOut } from "./session";

describe("email", () => {
  test("needs an address with a domain", () => {
    expect(isEmail("msolis@ibarrasolis.mx")).toBe(true);
    for (const bad of ["", "msolis", "a@b", "a b@c.mx", "a@@c.mx"])
      expect(isEmail(bad)).toBe(false);
  });
  test("a public mailbox never verifies a firm", () => {
    expect(workEmailError("msolis@ibarrasolis.mx")).toBeUndefined();
    for (const open of ["a@gmail.com", "a@OUTLOOK.com", "a@yahoo.com.mx"])
      expect(workEmailError(open)).toMatch(/correo de trabajo/);
    expect(workEmailError("nada")).toMatch(/correo/);
  });
});

describe("code", () => {
  test("a pasted or autofilled code keeps six digits", () => {
    expect(parseCode("615 902")).toBe("615902");
    expect(parseCode("Código: 615-9021")).toBe("615902");
    expect(parseCode("ab")).toBe("");
  });
  afterEach(() => vi.unstubAllEnvs());
  test("the sample code works only in a build flagged as a demo", () => {
    for (const flag of ["", "0", "true"]) {
      vi.stubEnv("NEXT_PUBLIC_GALEEUZ_DEMO", flag);
      expect(checkCode("123456", 0, 0)).toBe("wrong");
    }
  });
  test("expires after ten minutes, before it is compared", () => {
    vi.stubEnv("NEXT_PUBLIC_GALEEUZ_DEMO", "1");
    const sent = 1_000;
    expect(checkCode("123456", sent, sent + 599_999)).toBe("ok");
    expect(checkCode("615902", sent, sent)).toBe("wrong");
    expect(checkCode("123456", sent, sent + 600_000)).toBe("expired");
  });
});

test("after signing in only a path of this origin is followed", () => {
  expect(safeReturn("/cases/exp0?share=1#a")).toBe("/cases/exp0?share=1#a");
  for (const bad of [
    null,
    "",
    "cases",
    "//evil.test",
    "/\\evil.test",
    "/\t/evil.test",
    "https://evil.test",
    "javascript:alert(1)",
    "/.//evil.test",
    "/login",
    "/verify",
  ])
    expect(safeReturn(bad)).toBe("/");
});

test("a signup step needs the ones before it", () => {
  expect(signupGate("firm", undefined)).toBeUndefined();
  for (const step of ["plan", "team"] as const) {
    expect(signupGate(step, undefined)).toBe("/signup");
    expect(signupGate(step, { verified: false })).toBe("/signup");
    expect(signupGate(step, { verified: true })).toBeUndefined();
  }
});

describe("invitation", () => {
  const open = {
    email: "frueda@ibarrasolis.mx",
    state: "pending" as const,
    expires: "2027-01-19",
  };
  test("is open through its last day", () => {
    expect(invitationState(open, "2027-01-19")).toBe("open");
    expect(invitationState(open, "2027-01-19", "FRueda@ibarrasolis.mx")).toBe(
      "open",
    );
  });
  test("expired, revoked and unknown look the same", () => {
    expect(invitationState(open, "2027-01-20")).toBe("expired");
    expect(invitationState({ ...open, state: "revoked" }, "2027-01-01")).toBe(
      "expired",
    );
    expect(invitationState(undefined, "2027-01-01")).toBe("expired");
  });
  test("an accepted one is used; another account cannot take it", () => {
    expect(invitationState({ ...open, state: "accepted" }, "2027-01-01")).toBe(
      "used",
    );
    expect(invitationState(open, "2027-01-01", "otra@x.mx")).toBe(
      "wrong_account",
    );
  });
  test("nobody is invited as owner", () => {
    expect(inviteRoles.map(([value]) => value)).toEqual([
      "admin",
      "member",
      "restricted",
    ]);
  });
});

test("a skipped first-use step saves nothing", () => {
  const chosen = {
    jurisdictions: ["España"],
    areas: ["Litigio", "Fiscal"],
    language: "es-MX",
    currency: "MXN",
  };
  expect(firstUseChanges(chosen, [], ["Litigio"])).toEqual({
    prefs: { jurisdictions: "España", currency: "MXN" },
    language: "es-MX",
    areas: ["Fiscal"],
  });
  expect(firstUseChanges(chosen, [1, 2, 3], [])).toEqual({
    prefs: {},
    areas: [],
  });
});

describe("payment", () => {
  test("is not configured without a publishable key and a server secret", () => {
    expect(payment(undefined, "seti_x_secret_y")).toBe("unconfigured");
    expect(payment("", undefined)).toBe("unconfigured");
    expect(payment("pk_x", undefined)).toBe("fields");
    expect(payment("pk_x", "seti_x_secret_y")).toBe("ready");
    // A secret key must never be used in a browser.
    expect(payment("sk_x", "seti_x_secret_y")).toBe("unconfigured");
  });
  test("only a succeeded setup counts; a card error is a refusal", () => {
    expect(cardOutcome({ setupIntent: { status: "succeeded" } })).toBe("ok");
    expect(cardOutcome({ error: { type: "card_error" } })).toBe("declined");
    expect(cardOutcome({ error: { type: "api_error" } })).toBe("failed");
    expect(cardOutcome({ setupIntent: { status: "processing" } })).toBe(
      "failed",
    );
    expect(cardOutcome({})).toBe("failed");
  });
});

test("every page admits only Stripe's documented origins outside the app", async () => {
  const [rule] = await nextConfig("phase-production-build").headers!();
  // Every page: the app moves between screens without loading a new one.
  expect(rule.source).toBe("/:path*");
  const csp = rule.headers[0].value;
  const outside = csp.split(/[\s;]+/).filter((s) => s.startsWith("https:"));
  expect([...new Set(outside)].sort()).toEqual([
    "https://*.js.stripe.com",
    "https://api.stripe.com",
    "https://hooks.stripe.com",
    "https://js.stripe.com",
  ]);
  expect(csp).not.toContain("'unsafe-eval'");
});

test("only a demo build starts signed in, and signing out holds", () => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => stored.set(k, v),
  });
  expect(signedIn()).toBe(false);
  vi.stubEnv("NEXT_PUBLIC_GALEEUZ_DEMO", "1");
  expect(signedIn()).toBe(true);
  signOut();
  expect(signedIn()).toBe(false);
  signIn();
  vi.stubEnv("NEXT_PUBLIC_GALEEUZ_DEMO", "");
  expect(signedIn()).toBe(true);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  // Without storage nobody is signed in.
  expect(signedIn()).toBe(false);
});

test("corrections to what was learned are kept unless the step is skipped", () => {
  const chosen = {
    jurisdictions: [],
    areas: [],
    language: "es-MX",
    currency: "MXN",
    learned: ["Arrendador"],
  };
  expect(firstUseChanges(chosen, [], []).prefs.learned).toBe("Arrendador");
  expect(firstUseChanges(chosen, [4], []).prefs.learned).toBeUndefined();
});

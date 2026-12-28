/**
 * The rules of sign-in, account creation, invitations and first use. They only
 * shape what the screens offer: the server authenticates, verifies the domain,
 * charges and decides every date, and repeats each check.
 */
import type { Role } from "../../contracts";
import { emailDomain, verifiableDomain } from "../firm/model";
import { demoMode } from "../overview/config";

export const isEmail = (email: string) => emailDomain(email.trim()) !== "";

export function workEmailError(email: string) {
  if (!isEmail(email)) return "Escribe un correo válido.";
  return verifiableDomain(email.trim())
    ? undefined
    : "Usa tu correo de trabajo: un buzón público no verifica el dominio del despacho.";
}

export const parseCode = (value: string) =>
  value.replace(/\D/g, "").slice(0, 6);

export const codeLife = 10 * 60_000;
// Fixture: there is no server in local mode, so no code is really sent. The
// server issues and checks the real one.
const demoCode = () => (demoMode() ? "123456" : undefined);

export function checkCode(code: string, sentAt: number, now: number) {
  if (now - sentAt >= codeLife) return "expired" as const;
  return code === demoCode() ? ("ok" as const) : ("wrong" as const);
}

/** Where to go after signing in: a path of this origin, or the home page. */
export function safeReturn(next: string | null | undefined) {
  // Control characters and backslashes are rewritten by URL parsers.
  if (!next?.startsWith("/") || /[\u0000-\u001f\\]/.test(next)) return "/";
  const url = new URL(next, "http://app");
  const path = url.pathname;
  if (url.origin !== "http://app" || path.startsWith("//")) return "/";
  return /^\/(login|verify)(\/|$)/.test(path)
    ? "/"
    : path + url.search + url.hash;
}

export type SignupStep = "firm" | "plan" | "team";

/** Returns where to send someone who skipped a step. */
export function signupGate(
  step: SignupStep,
  draft: { verified: boolean } | undefined,
) {
  return step === "firm" || draft?.verified ? undefined : "/signup";
}

export type Invited = {
  email: string;
  state: "pending" | "accepted" | "expired" | "revoked";
  /** Last day it can be accepted, as YYYY-MM-DD. */
  expires: string;
};

export function invitationState(
  invitation: (Pick<Invited, "state"> & Partial<Invited>) | undefined,
  today: string,
  signedIn?: string,
) {
  if (invitation?.state === "accepted") return "used" as const;
  // Without a last day it is not open.
  if (invitation?.state !== "pending" || today > (invitation.expires ?? ""))
    return "expired" as const;
  return signedIn && signedIn.toLowerCase() !== invitation.email?.toLowerCase()
    ? ("wrong_account" as const)
    : ("open" as const);
}

/** A workspace has one owner, so no invitation offers that role. */
export const inviteRoles: [Role, string][] = [
  ["admin", "Administrador"],
  ["member", "Miembro"],
  ["restricted", "Restringido"],
];

export type FirstUse = {
  jurisdictions: string[];
  areas: string[];
  language: string;
  currency: string;
  /** The values learned from a reference document, as corrected. */
  learned?: string[];
};

/** What "Guardar y entrar" writes. Steps are numbered as on screen. */
export function firstUseChanges(
  chosen: FirstUse,
  skipped: number[],
  known: string[],
) {
  const kept = (step: number) => !skipped.includes(step);
  return {
    prefs: {
      ...(kept(1) && { jurisdictions: chosen.jurisdictions.join("\n") }),
      ...(kept(3) && { currency: chosen.currency }),
      ...(kept(4) && chosen.learned && { learned: chosen.learned.join("\n") }),
    } as Record<string, string>,
    ...(kept(3) && { language: chosen.language }),
    areas: kept(2) ? chosen.areas.filter((a) => !known.includes(a)) : [],
  };
}

/**
 * Card fields need Stripe's publishable key; confirming them also needs the
 * client secret of a SetupIntent the server creates.
 */
export function payment(key: string | undefined, secret: string | undefined) {
  if (!key?.startsWith("pk_")) return "unconfigured" as const;
  return secret ? ("ready" as const) : ("fields" as const);
}

export type CardOutcome = "ok" | "declined" | "failed";

export function cardOutcome(result: {
  error?: { type: string };
  setupIntent?: { status: string };
}): CardOutcome {
  if (result.error)
    return result.error.type === "card_error" ? "declined" : "failed";
  return result.setupIntent?.status === "succeeded" ? "ok" : "failed";
}

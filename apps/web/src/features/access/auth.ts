/**
 * The access port: who is signing in, their invitation and their firms. The
 * local adapter keeps the sample behavior; the server authenticates for real.
 */
import {
  RepositoryError,
  type ActiveSession,
  type CodePurpose,
  type CodeResult,
  type InvitationLink,
  type SecondFactor,
  type SendCode,
  type Session,
  type SignupOffer,
  type TeamInvite,
  type VerifyCode,
  type Workspaces,
} from "../../contracts";
import { apiBase, demoMode, localDelay } from "../overview/config";
import { day } from "../overview/model";
import { repository } from "../overview/repository";
import {
  currentWorkspace,
  memberships,
  switchWorkspace,
} from "../overview/workspaces";
import { httpAuth } from "./http-auth";
import { checkCode, invitationState } from "./model";
import { flow, signedIn, signIn, signOut } from "./session";

export interface Auth {
  /** The server emails the code and answers the same for any address. */
  sendCode(input: SendCode): Promise<void>;
  /** `ok` opens the session, and accepts the invitation or creates the firm. */
  verifyCode(input: VerifyCode): Promise<CodeResult>;
  session(): Promise<Session | null>;
  signOut(): Promise<void>;
  /** `redirect` when the page is leaving for the provider. */
  provider(
    name: "google" | "microsoft",
    next: string,
  ): Promise<"signed-in" | "redirect">;
  /** `null` for a link nobody issued. */
  invitation(token: string): Promise<InvitationLink | null>;
  /** Records the name and emails the code to the invited address. */
  acceptInvitation(token: string, name: string): Promise<void>;
  invite(invitations: TeamInvite[]): Promise<void>;
  workspaces(): Promise<Workspaces>;
  switchWorkspace(id: string): Promise<void>;
  offer(): Promise<SignupOffer>;
  /** Where this account is signed in, the asking session first. */
  sessions(): Promise<ActiveSession[]>;
  closeSession(id: string): Promise<void>;
  /** Every session but the one asking. */
  closeOtherSessions(): Promise<void>;
  secondFactor(): Promise<SecondFactor>;
  /** The server's page that enrolls an authenticator. */
  enrollSecondFactor(): Promise<string>;
  disableSecondFactor(): Promise<void>;
}

// Fixtures of local mode.
const sample = {
  state: "pending",
  firm: "Ibarra & Solís Abogados",
  domain: "ibarrasolis.mx",
  by: "Mariana Solís",
  title: "Asociada",
  role: "member",
  email: "frueda@ibarrasolis.mx",
  expires: "2027-01-19",
} as const;
const invitations: Record<
  string,
  Extract<InvitationLink, { email: string }> | { state: "accepted" }
> = {
  ejemplo: sample,
  vencida: { ...sample, expires: "2026-01-19" },
  usada: { state: "accepted" },
  "otra-cuenta": { ...sample, signedIn: "dibarra@ibarrasolis.mx" },
};
const sessions: ActiveSession[] = [
  {
    id: "s-windows",
    name: "Chrome en Windows",
    where: "Ciudad de México · esta sesión",
    device: "desktop",
    current: true,
  },
  {
    id: "s-iphone",
    name: "Safari en iPhone",
    where: "Ciudad de México · hoy, 8:14",
    device: "phone",
  },
  {
    id: "s-mac",
    name: "Safari en Mac",
    where: "Querétaro · 8 ene 2027",
    device: "laptop",
  },
];
const unmanaged = () =>
  new RepositoryError(
    "forbidden",
    "Todavía no se puede administrar desde aquí.",
  );
const without = <T extends { signedIn?: string }>(invitation: T) => {
  const copy = { ...invitation };
  delete copy.signedIn;
  return copy;
};
const offer: SignupOffer = {
  plans: [
    { id: "essential", label: "Esencial · USD 100 al mes" },
    { id: "professional", label: "Profesional · USD 250 al mes" },
    { id: "intensive", label: "Intensivo · USD 600 al mes" },
  ],
};

export function localAuth({
  now = Date.now,
  profile = () => repository.preferences(),
  save = async (values: Record<string, string>) =>
    void (await repository.batch([{ op: "prefs", values }])),
}: {
  now?: () => number;
  profile?: () => Promise<Record<string, string>>;
  save?: (values: Record<string, string>) => Promise<void>;
} = {}): Auth {
  // Kept with the preferences: a closed sample session stays closed.
  const closed = async (): Promise<string[]> =>
    JSON.parse((await profile()).closedSessions || "[]");
  const close = async (ids: string[]) =>
    save({
      closedSessions: JSON.stringify([
        ...new Set([...(await closed()), ...ids]),
      ]),
    });
  // When each code was "sent". Nothing is really sent in local mode.
  const sent = new Map<string, number>();
  const find = (token: string): InvitationLink | null => {
    if (!Object.hasOwn(invitations, token)) return null;
    const found = invitations[token]!;
    const state = invitationState(found, day());
    return state === "open"
      ? found
      : { state: state === "used" ? "accepted" : "expired" };
  };
  // Who left a session no longer opens the invitation with it.
  let left = false;
  return {
    async sendCode({ email }) {
      await localDelay();
      sent.set(email, now());
    },
    async verifyCode({ email, code }) {
      await localDelay();
      const result = checkCode(code, sent.get(email) ?? -Infinity, now());
      if (result === "ok") {
        sent.delete(email);
        signIn();
      }
      return result;
    },
    async session() {
      await localDelay();
      if (!signedIn()) return null;
      const { name = "", email = "", memberId = "" } = await profile();
      return { memberId, email, name, workspace: currentWorkspace() };
    },
    async signOut() {
      await localDelay();
      signOut();
      left = true;
    },
    async provider() {
      await localDelay();
      // No provider runs in local mode: only a demo lets the button in.
      if (demoMode()) signIn();
      return "signed-in";
    },
    async invitation(token) {
      await localDelay();
      const found = find(token);
      return left && found && "signedIn" in found ? without(found) : found;
    },
    async acceptInvitation(token) {
      await localDelay();
      const found = find(token);
      if (found?.state !== "pending")
        throw new RepositoryError("not_found", "Esta invitación ya no abre.");
      sent.set(found.email, now());
    },
    // No mail leaves local mode.
    invite: localDelay,
    async workspaces() {
      await localDelay();
      return { items: memberships(), current: currentWorkspace() };
    },
    async switchWorkspace(id) {
      await localDelay();
      switchWorkspace(id);
    },
    async offer() {
      await localDelay();
      return offer;
    },
    async sessions() {
      const gone = await closed();
      return sessions.filter((s) => s.current || !gone.includes(s.id));
    },
    async closeSession(id) {
      await close([id]);
    },
    async closeOtherSessions() {
      await close(sessions.filter((s) => !s.current).map((s) => s.id));
    },
    async secondFactor() {
      return { enabled: true, since: "2026-03-03", manageable: false };
    },
    async enrollSecondFactor() {
      throw unmanaged();
    },
    async disableSecondFactor() {
      throw unmanaged();
    },
  };
}

/** The single place that selects the adapter. */
export const auth: Auth = apiBase ? httpAuth(apiBase) : localAuth();

function keepPending(email: string, purpose: CodePurpose, next: string) {
  flow.pending = { email, purpose, next, sentAt: Date.now() };
}

/** Asks for a code and, once sent, keeps what the code screen needs. */
export async function requestCode(
  email: string,
  purpose: CodePurpose,
  next = "/",
) {
  const draft = purpose === "signup" ? flow.draft : undefined;
  await auth.sendCode({
    email,
    purpose,
    ...(draft && {
      signup: { firm: draft.firm, name: draft.name, job: draft.job },
    }),
  });
  keepPending(email, purpose, next);
}

export async function acceptInvitation(
  token: string,
  email: string,
  name: string,
) {
  await auth.acceptInvitation(token, name);
  keepPending(email, "invite", "/");
}

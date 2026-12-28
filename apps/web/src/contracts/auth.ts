// Sign-in, invitations and the firms of a person. See README.md, "Access".
import type { Role } from "./firm";

export type CodePurpose = "login" | "signup" | "invite";

export type SendCode = {
  email: string;
  purpose: CodePurpose;
  /** Only with `signup`: the firm to create once the code is verified. */
  signup?: { firm: string; name: string; job: string };
};
export type VerifyCode = {
  email: string;
  code: string;
  purpose: CodePurpose;
};
export type CodeResult = "ok" | "wrong" | "expired";

export type Session = {
  memberId: string;
  email: string;
  name: string;
  /** Id of the firm this session works in. */
  workspace: string;
  /** Who this is in that firm. The client never writes these. */
  role?: "Propietario" | "Editor" | "Lector";
  /** An `Externo` account. */
  external?: boolean;
  /** Id of the only matter a guest was invited to. */
  guest?: string;
};

export type Membership = {
  id: string;
  name: string;
  /** Job and role in that firm, such as "Socia · Propietario". */
  job?: string;
  pending?: number;
};
export type Workspaces = { items: Membership[]; current: string };

/** A closed invitation says nothing about who it was for. */
export type InvitationLink =
  | { state: "accepted" | "expired" | "revoked" }
  | {
      state: "pending";
      email: string;
      /** Last day it can be accepted, as YYYY-MM-DD. */
      expires: string;
      firm: string;
      /** Verified domain of the firm. */
      domain: string;
      by: string;
      title: string;
      role: Role;
      /** Set when another account is signed in. */
      signedIn?: string;
    };

export type TeamInvite = { email: string; role: Role };

/** What the server offers at the card step of a signup. */
export type SignupOffer = {
  plans: { id: string; label: string }[];
  /** Client secret of a Stripe SetupIntent. Without it no card is confirmed. */
  secret?: string;
};

/** One place this account is signed in. */
export type ActiveSession = {
  id: string;
  /** Such as "Chrome en Windows". */
  name: string;
  /** Such as "Ciudad de México · hoy, 8:14". */
  where: string;
  device: "desktop" | "phone" | "laptop";
  /** The session asking: it is closed by signing out, not from the list. */
  current?: boolean;
};

export type SecondFactor = {
  enabled: boolean;
  /** YYYY-MM-DD. */
  since?: string;
  /** False where nothing can enroll or disable it (local mode). */
  manageable: boolean;
};

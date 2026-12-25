import { CalendarX, type LucideIcon, MailCheck, UserX } from "lucide-react";
import { useCallback, useState } from "react";
import { Button, TextField } from "@/shared/ui";
import { useCall, useLoad } from "@/shared/use-load";
import type { InvitationLink } from "../../contracts";
import { emailDomain } from "../firm/model";
import { day } from "../overview/model";
import { go } from "../overview/store";
import { acceptInvitation, auth } from "./auth";
import { Failed, Heading, Page, submit, Waiting } from "./layout";
import { invitationState, inviteRoles } from "./model";

const date = (value: string) =>
  new Date(value + "T12:00").toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export function InvitationPage({ token }: { token: string }) {
  const load = useCallback(() => auth.invitation(token), [token]);
  const { data: invitation, error, retry } = useLoad(load);
  if (invitation === undefined)
    return (
      <Page>
        <Waiting error={error} retry={retry} />
      </Page>
    );
  return <Invite token={token} invitation={invitation} reload={retry} />;
}

function Invite({
  token,
  invitation,
  reload,
}: {
  token: string;
  invitation: InvitationLink | null;
  reload: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const { busy, failed, run } = useCall();
  const signedIn =
    invitation?.state === "pending" ? invitation.signedIn : undefined;
  const state = invitationState(invitation ?? undefined, day(), signedIn);
  if (state === "expired")
    return (
      <Closed icon={CalendarX} title="Esta invitación venció">
        Pide una invitación nueva a quien te invitó.
      </Closed>
    );
  if (state === "used")
    return (
      <Closed
        icon={MailCheck}
        title="Esta invitación ya se usó"
        to="Entrar"
        onClick={() => go("/login")}
      >
        Si la aceptaste tú, entra con tu correo.
      </Closed>
    );
  if (state === "wrong_account")
    return (
      <Closed
        icon={UserX}
        title="Esta invitación es para otro correo"
        to="Usar otro correo"
        // Leaving this session is what lets the invited address open it.
        onClick={() => void auth.signOut().then(reload)}
      >
        Entra con el correo que la recibió.
      </Closed>
    );
  // Open, so it is the pending one.
  const { firm, by, title, role, email, domain, expires } =
    invitation as Extract<InvitationLink, { state: "pending" }>;
  return (
    <Page>
      <Heading title={"Únete a " + firm}>
        {by} te invitó como {title}, con rol{" "}
        {inviteRoles.find(([id]) => id === role)?.[1]}.
      </Heading>
      <form
        className="ac-form"
        noValidate
        onSubmit={submit(() => {
          if (!name.trim()) return setError("Escribe tu nombre.");
          void run(async () => {
            await acceptInvitation(token, email, name.trim());
            go("/verify");
          });
        })}
      >
        <TextField
          label="Correo de la invitación"
          type="email"
          autoComplete="email"
          value={email}
          readOnly
        />
        <TextField
          label="Tu nombre"
          autoComplete="name"
          value={name}
          error={error}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
        />
        <Failed message={failed} />
        <Button type="submit" variant="primary" size="large" loading={busy}>
          Enviar código y unirme
        </Button>
      </form>
      <p className="ac-note">
        {emailDomain(email) === domain &&
          `Tu correo es del dominio verificado ${domain}. `}
        Entras con el rol que eligió quien te invitó. La invitación vence el{" "}
        {date(expires)}. Si no esperabas este correo, ignóralo: no se crea
        ninguna cuenta.
      </p>
    </Page>
  );
}

function Closed({
  icon: Icon,
  title,
  to,
  onClick,
  children,
}: {
  icon: LucideIcon;
  title: string;
  to?: string;
  onClick?: () => void;
  children: string;
}) {
  return (
    <Page wide>
      <Icon className="ac-icon" aria-hidden="true" />
      <Heading title={title}>{children}</Heading>
      {to && (
        <Button className="ac-fit" onClick={onClick}>
          {to}
        </Button>
      )}
    </Page>
  );
}

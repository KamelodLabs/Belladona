import { CalendarX, type LucideIcon, MailCheck, UserX } from "lucide-react";
import { useState } from "react";
import { Button, TextField } from "@/shared/ui";
import { emailDomain } from "../firm/model";
import { day } from "../overview/model";
import { go } from "../overview/store";
import { Heading, Page, submit } from "./layout";
import { invitationState, inviteRoles, type Invited } from "./model";
import { sendCode } from "./session";

type Invitation = Invited & {
  firm: string;
  domain: string;
  by: string;
  title: string;
  role: string;
  /** Set when the server sees another account signed in. */
  signedIn?: string;
};

// Fixtures: the server resolves the link and never sends an unknown one a name.
const sample: Invitation = {
  firm: "Ibarra & Solís Abogados",
  domain: "ibarrasolis.mx",
  by: "Mariana Solís",
  title: "Asociada",
  role: "member",
  email: "frueda@ibarrasolis.mx",
  state: "pending",
  expires: "2027-01-19",
};
const fixtures: Record<string, Invitation> = {
  ejemplo: sample,
  vencida: { ...sample, expires: "2026-01-19" },
  usada: { ...sample, state: "accepted" },
  "otra-cuenta": { ...sample, signedIn: "dibarra@ibarrasolis.mx" },
};

const date = (value: string) =>
  new Date(value + "T12:00").toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export function InvitationPage({ token }: { token: string }) {
  const invitation = Object.hasOwn(fixtures, token)
    ? fixtures[token]
    : undefined;
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const state = invitationState(invitation, day(), invitation?.signedIn);
  if (state === "expired")
    return (
      <Closed icon={CalendarX} title="Esta invitación venció">
        Pide una invitación nueva a quien te invitó.
      </Closed>
    );
  if (state === "used")
    return (
      <Closed icon={MailCheck} title="Esta invitación ya se usó" to="Entrar">
        Si la aceptaste tú, entra con tu correo.
      </Closed>
    );
  if (state === "wrong_account")
    return (
      <Closed
        icon={UserX}
        title="Esta invitación es para otro correo"
        to="Usar otro correo"
      >
        Entra con el correo que la recibió.
      </Closed>
    );
  const { firm, by, title, role, email, domain, expires } = invitation!;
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
          sendCode(email, "invite");
          go("/verify");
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
        <Button type="submit" variant="primary" size="large">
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
  children,
}: {
  icon: LucideIcon;
  title: string;
  to?: string;
  children: string;
}) {
  return (
    <Page wide>
      <Icon className="ac-icon" aria-hidden="true" />
      <Heading title={title}>{children}</Heading>
      {to && (
        <Button className="ac-fit" onClick={() => go("/login")}>
          {to}
        </Button>
      )}
    </Page>
  );
}

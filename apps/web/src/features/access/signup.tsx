import { useState } from "react";
import { Button, SelectField, TextField } from "@/shared/ui";
import { verifiableDomain } from "../firm/model";
import { useCall } from "@/shared/use-load";
import type { Role } from "../../contracts";
import { go } from "../overview/store";
import { auth, requestCode } from "./auth";
import { Failed, Heading, Page, Redirect, submit } from "./layout";
import { inviteRoles, isEmail, signupGate, workEmailError } from "./model";
import { flow, keepDraft, type Draft } from "./session";

const jobs = [
  "Socia",
  "Socio",
  "Asociada",
  "Asociado",
  "Abogada",
  "Abogado",
  "Dirección jurídica",
  "Pasante",
];

export function FirmStep() {
  const [draft, setDraft] = useState<Draft>(
    () =>
      flow.draft ?? {
        firm: "",
        name: "",
        job: jobs[0],
        email: "",
        verified: false,
      },
  );
  const [errors, setErrors] = useState<Partial<Draft>>({});
  const { busy, failed, run } = useCall();
  const bind = (key: "firm" | "name" | "job" | "email") => ({
    name: key,
    value: draft[key],
    error: errors[key] as string | undefined,
    onChange: (e: { target: { value: string } }) => {
      setDraft({ ...draft, [key]: e.target.value });
      setErrors({ ...errors, [key]: undefined });
    },
  });
  return (
    <Page>
      <Heading title="Crear tu despacho">
        Paso 1 de 3 · Después agregas tu tarjeta y empieza la prueba de 14 días.
        No se cobra hasta el día 15.
      </Heading>
      <form
        className="ac-form"
        noValidate
        onSubmit={submit(() => {
          const found = {
            ...(!draft.firm.trim() && { firm: "Escribe el nombre." }),
            ...(!draft.name.trim() && { name: "Escribe tu nombre." }),
            ...(workEmailError(draft.email) && {
              email: workEmailError(draft.email),
            }),
          };
          setErrors(found);
          if (Object.keys(found).length) return;
          const email = draft.email.trim();
          keepDraft({ ...draft, email, verified: false });
          void run(async () => {
            await requestCode(email, "signup");
            go("/verify");
          });
        })}
      >
        <TextField
          label="Nombre del despacho"
          autoComplete="organization"
          {...bind("firm")}
        />
        <TextField label="Tu nombre" autoComplete="name" {...bind("name")} />
        <SelectField
          label="Tu función"
          autoComplete="organization-title"
          options={jobs}
          {...bind("job")}
        />
        <TextField
          label="Correo de trabajo"
          type="email"
          autoComplete="email"
          {...bind("email")}
        />
        <p className="ac-help">
          Te enviaremos un código de 6 dígitos. Al confirmarlo, el dominio de tu
          correo de trabajo queda verificado como el de tu despacho.
        </p>
        <Failed message={failed} />
        <Button type="submit" variant="primary" size="large" loading={busy}>
          Enviar código
        </Button>
      </form>
      <Button variant="link" onClick={() => go("/login")}>
        ¿Ya tienes cuenta? Entrar
      </Button>
    </Page>
  );
}

export function TeamStep() {
  const draft = flow.draft;
  const [rows, setRows] = useState(() =>
    [0, 1, 2].map(() => ({ email: "", role: "member" })),
  );
  const [bad, setBad] = useState<number[]>([]);
  const { busy, failed, run } = useCall();
  const away = signupGate("team", draft);
  if (away) return <Redirect to={away} />;
  const set = (i: number, values: Partial<(typeof rows)[number]>) => {
    setRows(rows.map((r, at) => (at === i ? { ...r, ...values } : r)));
    setBad([]);
  };
  return (
    <Page wide>
      <Heading title="Invita a tu equipo">
        Paso 3 de 3 · {draft!.firm}. Cada persona recibe un enlace a su correo.
        Puedes hacerlo después en Despacho · Equipo.
      </Heading>
      <form
        className="ac-form"
        noValidate
        onSubmit={submit(() => {
          const wrong = rows.flatMap((r, i) =>
            r.email.trim() && !isEmail(r.email) ? [i] : [],
          );
          if (wrong.length) return setBad(wrong);
          // The server sends the invitations and marks who is external.
          void run(async () => {
            const invited = rows.flatMap((r) =>
              r.email.trim()
                ? [{ email: r.email.trim(), role: r.role as Role }]
                : [],
            );
            if (invited.length) await auth.invite(invited);
            go("/onboarding");
          });
        })}
      >
        {rows.map((row, i) => (
          <div className="ac-invite" key={i}>
            <TextField
              label="Correo"
              type="email"
              autoComplete="off"
              value={row.email}
              error={bad.includes(i) ? "Escribe un correo válido." : ""}
              onChange={(e) => set(i, { email: e.target.value })}
            />
            <SelectField
              label="Rol"
              autoComplete="off"
              value={row.role}
              options={inviteRoles}
              onChange={(e) => set(i, { role: e.target.value })}
            />
          </div>
        ))}
        <Button
          variant="ghost"
          className="ac-add"
          onClick={() => setRows([...rows, { email: "", role: "member" }])}
        >
          + Añadir persona
        </Button>
        <p className="ac-help">
          Tú eliges el rol de cada persona. Un correo fuera de{" "}
          {verifiableDomain(draft!.email)} queda marcado como Externo: no
          confirma envíos, aprueba, publica playbooks ni compra
          restablecimientos. Restringido ve solo los expedientes que se le
          asignan.
        </p>
        <Failed message={failed} />
        <Button type="submit" variant="primary" size="large" loading={busy}>
          Enviar invitaciones y continuar
        </Button>
        <Button variant="ghost" size="large" onClick={() => go("/onboarding")}>
          Omitir por ahora
        </Button>
      </form>
    </Page>
  );
}

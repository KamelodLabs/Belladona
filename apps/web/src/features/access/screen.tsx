import { useEffect, useState } from "react";
import { Button, TextField } from "@/shared/ui";
import { demoMode } from "../overview/config";
import { go, useApp } from "../overview/store";
import { InvitationPage } from "./invite";
import { Heading, Page, Redirect, submit } from "./layout";
import { checkCode, codeLife, isEmail, parseCode, safeReturn } from "./model";
import { Onboarding } from "./onboarding";
import { PlanStep } from "./plan";
import { flow, sendCode, signIn, spendCode } from "./session";
import { FirmStep, TeamStep } from "./signup";

export function Access() {
  const { page, id = "", path } = useApp();
  if (page === "verify") return <Code key={path} />;
  if (page === "signup")
    return id === "plan" ? (
      <PlanStep />
    ) : id === "team" ? (
      <TeamStep />
    ) : (
      <FirmStep />
    );
  if (page === "invite") return <InvitationPage key={id} token={id} />;
  if (page === "onboarding") return <Onboarding />;
  return <SignIn />;
}

function SignIn() {
  const { query } = useApp();
  const next = safeReturn(query.get("next"));
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  return (
    <Page>
      <h1 className="ac-brand">Galeeuz</h1>
      <p className="ac-sub">Entra con tu correo del despacho</p>
      <form
        className="ac-form"
        noValidate
        onSubmit={submit(() => {
          if (!isEmail(email)) return setError("Escribe un correo válido.");
          // Never says whether the address has an account.
          sendCode(email.trim(), "login", next);
          go("/verify");
        })}
      >
        <TextField
          label="Correo"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          error={error}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
        />
        <Button type="submit" variant="primary" size="large">
          Continuar
        </Button>
      </form>
      <p className="ac-or">o</p>
      {/* The server runs the provider's flow and authenticates. The official
          marks are pending the owner's decision; a letter stands for them. */}
      {["Google", "Microsoft"].map((name) => (
        <Button
          key={name}
          size="large"
          onClick={() => {
            // No provider runs in local mode: only a demo lets the button in.
            if (demoMode()) signIn();
            go(next);
          }}
        >
          <b aria-hidden="true" className="ac-mark">
            {name[0]}
          </b>
          Continuar con {name}
        </Button>
      ))}
      <p className="ac-note">
        Si tu despacho usa inicio de sesión único (plan A medida), tu correo te
        lleva a su página de acceso.
      </p>
      <Button variant="link" onClick={() => go("/signup")}>
        ¿Tu despacho aún no usa Galeeuz? Crear despacho
      </Button>
    </Page>
  );
}

const time = (at: number) =>
  new Date(at).toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

function Code() {
  const pending = flow.pending;
  const [code, setCode] = useState("");
  const [state, setState] = useState<"ok" | "wrong" | "expired">("ok");
  const [sentAt, setSentAt] = useState(pending?.sentAt ?? 0);
  useEffect(() => {
    if (!sentAt) return;
    const timer = setTimeout(
      () => setState("expired"),
      sentAt + codeLife - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [sentAt]);
  if (!pending) return <Redirect to="/login" />;
  const expired = state === "expired";
  const resend = () => {
    sendCode(pending.email, pending.purpose, pending.next);
    setSentAt(flow.pending!.sentAt);
    setCode("");
    setState("ok");
  };
  return (
    <Page>
      <b className="ac-wordmark">Galeeuz</b>
      <Heading title="Escribe el código">
        Lo enviamos a {pending.email}. Vale 10 minutos.
      </Heading>
      <form
        className="ac-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (expired || code.length < 6) return;
          const result = checkCode(code, sentAt, Date.now());
          if (result !== "ok") return setState(result);
          const { purpose, next } = pending;
          spendCode();
          signIn();
          go(purpose === "signup" ? "/signup/plan" : next);
        }}
      >
        {/* One field over six boxes: paste and autofill just work. */}
        <div className="ac-code" data-state={state}>
          <input
            aria-label="Código de 6 dígitos"
            aria-invalid={state === "wrong" || undefined}
            aria-describedby={state === "ok" ? undefined : "ac-code-note"}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            disabled={expired}
            value={code}
            onChange={(e) => {
              setCode(parseCode(e.target.value));
              setState("ok");
            }}
          />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              aria-hidden="true"
              data-next={(!expired && i === code.length) || undefined}
            >
              {code[i]}
            </span>
          ))}
        </div>
        {state !== "ok" && (
          <p id="ac-code-note" className="ac-alert" role="alert">
            {expired
              ? `Este código venció a las ${time(sentAt + codeLife)}.`
              : "El código no coincide. Revisa el último correo."}
          </p>
        )}
        {expired ? (
          <Button variant="primary" size="large" onClick={resend}>
            Enviar código nuevo
          </Button>
        ) : (
          <Button
            type="submit"
            variant="primary"
            size="large"
            disabled={code.length < 6 || state === "wrong"}
          >
            {pending.purpose === "signup" ? "Continuar" : "Entrar"}
          </Button>
        )}
      </form>
      <div className="ac-links">
        {!expired && (
          <>
            <Button variant="link" onClick={resend}>
              Reenviar código
            </Button>
            <span aria-hidden="true">·</span>
          </>
        )}
        <Button
          variant="link"
          onClick={() =>
            pending.purpose === "invite"
              ? history.back()
              : go(pending.purpose === "signup" ? "/signup" : "/login")
          }
        >
          Usar otro correo
        </Button>
      </div>
    </Page>
  );
}

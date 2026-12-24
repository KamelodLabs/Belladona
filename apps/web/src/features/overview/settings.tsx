import { useState } from "react";
import { prefs, useApp, go, open } from "./store";
import { A, Btn, Field } from "./ui";
export function Access() {
  const { page } = useApp();
  return <AccessForm key={page} />;
}
function AccessForm() {
  const { page, p: saved } = useApp();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const p = { ...saved, ...draft };
  const [step, set] = useState(0);
  const onboarding = page === "onboarding";
  if (onboarding && saved.role === "Lector")
    return (
      <main className="portal stack" id="main-content">
        <h1>Configuración del despacho</h1>
        <p>
          Tu rol de lectura permite consultar el espacio. Para configurar el
          despacho, cambia el rol simulado.
        </p>
        <A to="/settings/firm">Cambiar rol simulado</A>
        <A to="/">Ir al despacho</A>
      </main>
    );
  const titles: Record<string, string> = {
    login: "Iniciar sesión",
    signup: "Crear cuenta",
    forgot: "Recuperar acceso",
    reset: "Nueva contraseña",
    verify: "Verifica tu identidad",
    sso: "Acceso empresarial",
    confirm: "Confirmar correo",
  };
  return (
    <main className="portal access stack" id="main-content">
      <b className="wordmark">Galeeuz</b>
      <article className="stack">
        {onboarding && <small>Paso {step + 1} de 3</small>}
        <h1>
          {onboarding
            ? ["Perfil profesional", "Tu despacho", "Primeros pasos"][step]
            : titles[page]}
        </h1>
        <small>
          Demostración local. No introduzcas credenciales reales. No se envían
          correos.
        </small>
        <form
          key={page + step}
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (onboarding) {
              if (step === 2) return;
              const values = {
                ...draft,
                ...(Object.fromEntries(new FormData(e.currentTarget)) as Record<
                  string,
                  string
                >),
              };
              setDraft(values);
              if (step === 1) prefs(values);
              set(step + 1);
              return;
            }
            go(
              page === "forgot"
                ? "/reset"
                : page === "signup"
                  ? "/confirm"
                  : page === "confirm"
                    ? "/onboarding"
                    : page === "reset"
                      ? "/login"
                      : p.mfa === "Sí" && page !== "verify"
                        ? "/verify"
                        : "/",
            );
          }}
        >
          {onboarding ? (
            step === 0 ? (
              <>
                <Field title="Nombre" name="name" value={p.name} required />
                <Field title="Cargo" name="position" value={p.position} />
                <Field
                  title="Jurisdicción"
                  name="jurisdiction"
                  value={p.jurisdiction}
                />
              </>
            ) : step === 1 ? (
              <>
                <Field
                  title="Nombre del despacho"
                  name="firm"
                  value={p.firm}
                  required
                />
                <Field
                  title="Tipo"
                  name="practice"
                  value={p.practice}
                  options={[
                    "Independiente",
                    "Despacho",
                    "Departamento jurídico",
                    "Otro",
                  ]}
                />
                <Field title="Área de práctica" name="area" value={p.area} />
              </>
            ) : (
              <>
                <Btn
                  className="primary"
                  disabled={p.role === "Lector"}
                  onClick={() => open("edit", { kind: "case" })}
                >
                  Crear expediente
                </Btn>
                <A to="/library">Incorporar documentos</A>
                <A to="/settings/team">Añadir integrantes de prueba</A>
              </>
            )
          ) : (
            <>
              {["signup", "forgot", "sso", "login"].includes(page) && (
                <Field
                  title="Correo de prueba"
                  type="email"
                  name="email"
                  value={p.email}
                  required
                />
              )}
              {["login", "signup", "reset"].includes(page) && (
                <Field
                  title="Contraseña ficticia"
                  name="password"
                  type="password"
                  required
                />
              )}
              {page === "verify" && (
                <label>
                  Código de prueba · 123456
                  <input inputMode="numeric" pattern="123456" required />
                </label>
              )}
              {page === "confirm" && (
                <p>
                  Simula la apertura del enlace de confirmación para continuar.
                </p>
              )}
            </>
          )}
          {onboarding && step === 1 && (
            <small>
              Al continuar se guardarán el perfil y el despacho en este
              navegador.
            </small>
          )}
          {step < 2 && <button className="primary">Continuar</button>}
          {onboarding && (
            <div className="between">
              {step > 0 && (
                <Btn
                  onClick={(e) => {
                    const fields = Object.fromEntries(
                      new FormData(e.currentTarget.form!),
                    ) as Record<string, string>;
                    setDraft({ ...draft, ...fields });
                    set(step - 1);
                  }}
                >
                  Anterior
                </Btn>
              )}
              <A to="/">
                {step === 2 ? "Ir al despacho" : "Configurar después"}
              </A>
            </div>
          )}
        </form>
        {page === "login" ? (
          <div className="between">
            <A to="/signup">Registro</A>
            <A to="/sso">SSO</A>
            <A to="/forgot">Olvidé mi contraseña</A>
          </div>
        ) : (
          <A to="/login">Volver al acceso</A>
        )}
        {!onboarding && <A to="/">Explorar la demostración</A>}
      </article>
    </main>
  );
}

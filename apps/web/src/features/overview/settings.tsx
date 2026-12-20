import { useState } from "react";
import { prefs, useApp, go, download, open, toast, save } from "./store";
import { row, fold } from "./model";
import { A, Btn, Field, Header, Edit, Find } from "./ui";
import { Activity } from "./records";
const sections: Record<string, [string, ...[string, string, string?][]]> = {
  account: [
    "Perfil",
    ["name", "Nombre"],
    ["email", "Correo"],
    ["position", "Cargo"],
    ["jurisdiction", "Jurisdicción"],
    ["language", "Idioma de respuesta", "Español|Inglés|Automático"],
  ],
  style: [
    "Apariencia",
    ["theme", "Tema", "light|dark"],
    ["density", "Densidad", "standard|compact"],
    ["font", "Fuente del documento", "Georgia|Arial|Times New Roman"],
    ["size", "Tamaño", "16|18|20|22"],
  ],
  assistant: [
    "Agente",

    ["tone", "Tono", "Formal|Claro|Conciso"],
    ["memory", "Memoria de nuevos expedientes", "Sí|No"],
    ["personal", "Recordar preferencias", "Sí|No"],
    ["instructions", "Instrucciones del despacho"],
  ],
  notifications: [
    "Notificaciones",
    ["alerts", "Vencimientos", "Hoy|Esta semana|Desactivar"],
    ["delivery", "Entregas", "Sí|No"],
  ],
  security: [
    "Seguridad",
    ["mfa", "Segundo factor simulado", "No|Sí"],
    ["session", "Sesión de demostración", "Personal|Compartida"],
  ],
  firm: [
    "Despacho",
    ["firm", "Nombre comercial"],
    ["role", "Simular rol", "Propietario|Editor|Lector"],
    ["country", "País"],
    ["area", "Área de práctica"],
    ["brand", "Mensaje de bienvenida al portal"],
  ],
  team: ["Miembros"],
  activity: ["Actividad y auditoría"],
  integrations: ["Integraciones"],
  usage: ["Consumo y proveedores"],
  data: ["Privacidad y datos"],
  support: ["Soporte", ["subject", "Asunto"], ["message", "Mensaje"]],
};
export function Settings() {
  const { id = "account", p, list, db } = useApp();
  const [q, set] = useState("");
  const [title, ...fields] = sections[id] || sections.account;
  const matches = Object.entries(sections).filter(([, v]) =>
    fold(v.join(" ")).includes(fold(q.trim())),
  );
  return (
    <>
      <Header title="Configuración">
        <Btn onClick={() => go("/login")}>Salir de la demo</Btn>
      </Header>
      <section className="settings">
        <nav className="stack">
          <Find value={q} set={set} />
          {!matches.length && <small role="status">Sin coincidencias</small>}
          {matches.map(([key, [title]]) => (
            <A
              key={key}
              className={id === key ? "active" : ""}
              to={"/settings/" + key}
            >
              {title}
            </A>
          ))}
          {fold("Catálogo KDL").includes(fold(q)) && (
            <A to="/lab">Catálogo KDL</A>
          )}
        </nav>
        <div className="stack" key={id}>
          <h2>{title}</h2>
          <small>
            Preferencias locales de demostración. Los servicios externos,
            identidad y permisos están simulados.
          </small>
          {fields.length > 0 && (
            <form
              className="stack"
              onChange={(e) => {
                if (id === "style" || id === "notifications") {
                  const field = e.target;
                  if (!(field instanceof HTMLSelectElement)) return;
                  prefs({ [field.name]: field.value });
                }
              }}
              onSubmit={(e) => {
                e.preventDefault();
                const values = Object.fromEntries(
                  new FormData(e.currentTarget),
                ) as Record<string, string>;
                if (id === "support") {
                  save(
                    row("event", values.subject, { text: values.message }),
                    "Solicitud registrada localmente",
                  );
                  return;
                }
                prefs(values);
                toast("Preferencias guardadas");
              }}
            >
              {fields.map(([name, label, opt]) => (
                <Field
                  key={name}
                  required={[
                    "name",
                    "email",
                    "firm",
                    "message",
                    "subject",
                  ].includes(name)}
                  name={name}
                  title={label}
                  type={name === "email" ? "email" : "text"}
                  options={opt?.split("|").map((v): [string, string] => [
                    v,
                    (
                      {
                        light: "Claro",
                        dark: "Oscuro",
                        standard: "Normal",
                        compact: "Compacta",
                      } as Record<string, string>
                    )[v] || v,
                  ])}
                  value={p[name]}
                  area={["message", "instructions"].includes(name)}
                />
              ))}
              {id !== "style" && id !== "notifications" && (
                <button className="primary">
                  {id === "support"
                    ? "Registrar solicitud"
                    : "Guardar preferencias"}
                </button>
              )}
            </form>
          )}
          {id === "team" && (
            <>
              <Btn
                className="primary"
                onClick={() => open("edit", { kind: "member" })}
              >
                Añadir integrante
              </Btn>
              {list("member").map((d) => (
                <div key={d.id} className="between line">
                  <b>
                    {d.name}
                    <small>{d.email}</small>
                  </b>
                  {d.tag}
                  <Edit d={d} />
                </div>
              ))}
            </>
          )}
          {id === "activity" && <Activity />}
          {id === "security" && (
            <A to="/forgot" className="outline">
              Restablecer contraseña
            </A>
          )}
          {id === "integrations" &&
            [
              "Google Drive",
              "OneDrive",
              "Google Calendar",
              "Microsoft Outlook",
              "Correo del despacho",
              "Investigación jurídica",
            ].map((n) => (
              <div className="between line" key={n}>
                {n}
                <Btn
                  className="outline"
                  onClick={() => prefs({ [n]: p[n] ? "" : "on" })}
                >
                  {p[n] ? "Desconectar" : "Conectar"}
                </Btn>
              </div>
            ))}
          {id === "usage" && (
            <>
              <article>
                {list("chat").reduce(
                  (n, c) => n + (c.messages?.length || 0),
                  0,
                )}{" "}
                consultas simuladas · {list("review").length} revisiones · $0
                MXN
              </article>
              {["Local", "OpenAI", "Anthropic", "Google"].map((n) => (
                <Btn
                  key={n}
                  aria-pressed={(p.provider || "Local") === n}
                  onClick={() => prefs({ provider: n })}
                >
                  {n}
                </Btn>
              ))}
            </>
          )}
          {id === "data" && (
            <>
              <Btn
                className="outline"
                onClick={() => download("galeeuz.json", JSON.stringify(db))}
              >
                Exportar registros sin originales binarios
              </Btn>
              <Btn className="danger" onClick={() => open("reset")}>
                Restablecer demostración
              </Btn>
            </>
          )}
          <A to="/onboarding">Configurar el espacio paso a paso</A>
        </div>
      </section>
    </>
  );
}
export function Access() {
  const { page, p } = useApp();
  const [step, set] = useState(0);
  const onboarding = page === "onboarding";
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
    <main className="portal stack" id="main-content">
      <b className="wordmark">Galeeuz</b>
      <article className="stack">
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
              prefs(
                Object.fromEntries(new FormData(e.currentTarget)) as Record<
                  string,
                  string
                >,
              );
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
                <Field title="Nombre del despacho" name="firm" value={p.firm} />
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
                  onClick={() => open("edit", { kind: "case" })}
                >
                  Crear expediente
                </Btn>
                <A to="/library">Incorporar documentos</A>
                <A to="/settings/team">Invitar equipo</A>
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
          {step < 2 && <button className="primary">Continuar</button>}
          {onboarding && (
            <div className="between">
              {step > 0 && <Btn onClick={() => set(step - 1)}>Anterior</Btn>}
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

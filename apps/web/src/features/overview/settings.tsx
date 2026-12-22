import { useView } from "./view";
import { useState } from "react";
import {
  prefs,
  useApp,
  go,
  download,
  open,
  toast,
  save,
  askText,
} from "./store";
import { row, fold, dataKey } from "./model";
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
    ["theme", "Tema", "light|dark|system"],
    ["density", "Densidad", "standard|compact"],
    [
      "font",
      "Fuente del documento",
      "var(--font-doc)|Georgia|Arial|Times New Roman",
    ],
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
  usage: ["Actividad del despacho"],
  data: ["Privacidad y datos"],
  support: ["Soporte", ["subject", "Asunto"], ["message", "Mensaje"]],
};
export function Settings() {
  const { id = "account", p, list, db } = useApp();
  const reader = p.role === "Lector";
  const [q, set] = useView<string>("settingsQuery", "");
  if (!Object.hasOwn(sections, id))
    return (
      <section>
        <h1>Sección de configuración no disponible</h1>
        <A to="/settings">Volver a configuración</A>
      </section>
    );
  const [title, ...fields] = sections[id];
  const shared = ["assistant", "support"].includes(id);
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
          <div className="settingsContext">
            <small>
              {p.firm} · {p.role}
            </small>
            <h2>{title}</h2>
            <span>
              {shared ? "Configuración del despacho" : "Sesión local"} ·{" "}
              {reader ? "Perfil de lectura" : p.name}
            </span>
          </div>
          <small>
            Preferencias locales de demostración. Los servicios externos,
            identidad y permisos están simulados.
          </small>
          {reader && (
            <small>
              Solo lectura para los datos del despacho. Puedes cambiar tus
              preferencias personales y el rol simulado en{" "}
              <A to="/settings/firm">Despacho</A>.
            </small>
          )}
          {id === "notifications" && (
            <small>
              Las alertas aparecen en el espacio de trabajo. No se envían
              correos.
            </small>
          )}
          {id === "support" && (
            <small>
              El asunto se verá en Actividad. La solicitud no se envía a
              soporte.
            </small>
          )}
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
                if (reader && shared) return;
                if (reader && id === "firm") {
                  prefs({ role: values.role });
                  return;
                }
                if (id === "support") {
                  save(
                    row("event", values.subject, { text: values.message }),
                    "Solicitud registrada localmente",
                  );
                  e.currentTarget.reset();
                  return;
                }
                prefs(values);
                toast("Preferencias guardadas");
              }}
            >
              {fields.map(([name, label, opt]) => {
                const input = (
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
                          system: "Sistema",
                          standard: "Normal",
                          compact: "Compacta",
                          "var(--font-doc)": "Source Serif 4",
                        } as Record<string, string>
                      )[v] || v,
                    ])}
                    value={p[name]}
                    area={["message", "instructions"].includes(name)}
                  />
                );
                return reader &&
                  (shared || (id === "firm" && name !== "role")) ? (
                  <fieldset
                    key={name}
                    disabled
                    style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
                  >
                    {input}
                  </fieldset>
                ) : (
                  input
                );
              })}
              {id !== "style" && id !== "notifications" && (
                <button className="primary" disabled={reader && shared}>
                  {id === "support"
                    ? "Registrar solicitud"
                    : "Guardar preferencias"}
                </button>
              )}
            </form>
          )}
          {id === "team" && (
            <>
              <small>
                Los integrantes solo se registran en este navegador. No se
                envían invitaciones.
              </small>
              <Btn
                className="primary"
                disabled={reader}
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
                <span>
                  {n}
                  <small>{p[n] ? "Simulación activa" : "Sin conexión"}</small>
                </span>
                <Btn
                  label={
                    (p[n]
                      ? "Detener simulación de "
                      : "Simular conexión con ") + n
                  }
                  aria-pressed={!!p[n]}
                  disabled={reader}
                  className="outline"
                  onClick={() => prefs({ [n]: p[n] ? "" : "on" })}
                >
                  {p[n] ? "Detener simulación" : "Simular conexión"}
                </Btn>
              </div>
            ))}
          {id === "usage" && (
            <>
              <dl className="usageSummary">
                {[
                  [
                    "Consultas",
                    list("chat").reduce(
                      (total, chat) => total + (chat.messages?.length ?? 0),
                      0,
                    ),
                  ],
                  ["Conversaciones", list("chat").length],
                  [
                    "Informes",
                    list("doc").filter((doc) => doc.type === "agent-report")
                      .length,
                  ],
                  ["Revisiones", list("review").length],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <A to="/assistant">Abrir agente</A>
              <A to="/reviews">Ver revisiones</A>
            </>
          )}
          {id === "data" && (
            <>
              <Btn
                className="outline"
                disabled={reader}
                onClick={async () => {
                  if (
                    await askText(
                      "¿Descargar todos los registros, incluidas conversaciones, datos de clientes y preferencias, sin archivos originales?",
                      "",
                      true,
                    )
                  ) {
                    const snapshot = JSON.stringify(db);
                    try {
                      if (localStorage.getItem(dataKey) !== snapshot)
                        return toast(
                          "Los datos o permisos cambiaron. Revisa la configuración antes de exportar.",
                        );
                    } catch {
                      return toast(
                        "No se pudo verificar el almacenamiento local. Vuelve a intentarlo.",
                      );
                    }
                    download("galeeuz.json", snapshot);
                  }
                }}
              >
                Exportar registros sin originales binarios
              </Btn>
              <Btn
                className="danger"
                disabled={reader}
                onClick={() => open("reset")}
              >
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

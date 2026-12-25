import { apiBase } from "../overview/config";
import { PlanPage } from "../usage";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Laptop,
  Lock,
  Monitor,
  Pencil,
  Plus,
  Smartphone,
} from "lucide-react";
import { useState } from "react";
import {
  Button,
  Modal,
  Radio,
  SegmentedControl,
  SelectField,
  TextField,
} from "@/shared/ui";
import { NotFound } from "../overview/not-found";
import { repository } from "../overview/repository";
import { askText, download, go, prefs, toast } from "../overview/store";
import { Header } from "../overview/ui";
import { firmOf, sessionOf } from "./data";
import { jurisdictions, type Cover } from "./jurisdictions";
import { actorOf, isAdmin, type Settings as Values } from "./model";
import { firmPort } from "./port";
import { requestVendor } from "./request-vendor";
import { auth } from "../access/auth";
import { date } from "../matters/model";
import { errorMessage, useLoad } from "@/shared/use-load";
import type { Firm } from "./use-firm";
import { Areas } from "./areas";
import { Grid, Note, shortDay } from "./ui";

const sections = [
  ["profile", "Perfil"],
  ["firm", "Despacho"],
  ["jurisdictions", "Jurisdicciones y materias"],
  ["plan", "Plan y uso"],
  ["security", "Datos y seguridad"],
] as const;

const Saved = () => (
  <span className="fm-saved">
    <Check aria-hidden="true" />
    Cambios guardados automáticamente
  </span>
);

/** Saves when the field is left, so each change is one audit entry. */
function Kept({
  label,
  value,
  save,
  ...props
}: {
  label: string;
  value: string;
  save: (value: string) => void;
  disabled?: boolean;
  help?: string;
  area?: boolean;
  rows?: number;
}) {
  const [typed, type] = useState<string>();
  return (
    <TextField
      {...props}
      label={label}
      value={typed ?? value}
      onChange={(e) => type(e.target.value)}
      onBlur={() => {
        if (typed !== undefined && typed !== value) save(typed);
        type(undefined);
      }}
    />
  );
}

function Profile({ firm }: { firm: Firm }) {
  const { p, data, me, outsider } = firm;
  const signature =
    p.signature ??
    [p.name, [p.title, p.area].filter(Boolean).join(" · "), data.name]
      .filter(Boolean)
      .join("\n");
  return (
    <>
      <Kept
        label="Nombre"
        value={p.name ?? ""}
        // An outsider cannot change who they are.
        disabled={outsider}
        save={(name) => {
          if (!name.trim()) return;
          if (me) firm.act({ type: "rename", name });
          prefs({ name: name.trim() });
        }}
      />
      <TextField
        label="Correo (lo administra el despacho)"
        value={p.email ?? ""}
        readOnly
      />
      <Kept
        area
        rows={3}
        label="Firma para escritos y correos"
        value={signature}
        save={(signature) => prefs({ signature })}
      />
      <div className="fm-row">
        <div>
          <b>Idioma de la interfaz</b>
          <small>
            Solo la interfaz y los avisos. Cada expediente define su idioma de
            trabajo.
          </small>
        </div>
        <SelectField
          label="Idioma de la interfaz"
          value={p.interfaceLanguage ?? "es"}
          onChange={(e) => prefs({ interfaceLanguage: e.target.value })}
          options={[
            ["es", "Español"],
            ["en", "English"],
            ["pt", "Português"],
          ]}
        />
      </div>
      <div className="fm-row">
        <div>
          <b>Tema</b>
          <small>Sistema sigue la apariencia de tu equipo.</small>
        </div>
        <SegmentedControl
          label="Tema"
          value={p.theme ?? "system"}
          onChange={(theme) => prefs({ theme })}
          options={[
            ["light", "Claro"],
            ["dark", "Oscuro"],
            ["system", "Sistema"],
          ]}
        />
      </div>
    </>
  );
}

function FirmSection({ firm }: { firm: Firm }) {
  const { data, admin } = firm;
  const change = (values: Values) => firm.act({ type: "firm", values });
  const keep = (key: keyof Values, label: string) => (
    <Kept
      key={key}
      label={label}
      value={String(data[key] ?? "")}
      disabled={!admin}
      save={async (value) => {
        if ((await change({ [key]: value })) && key === "name")
          prefs({ firm: value });
      }}
    />
  );
  const choose = (key: "zone" | "retention", label: string, all: string[]) => (
    <SelectField
      label={label}
      value={data[key]}
      disabled={!admin}
      onChange={(e) => change({ [key]: e.target.value })}
      options={[...new Set([data[key], ...all])]}
    />
  );
  return (
    <>
      {keep("name", "Nombre del despacho")}
      <div className="fm-two">
        {keep("taxId", "RFC")}
        {keep("phone", "Teléfono")}
      </div>
      {keep("address", "Domicilio")}
      <div className="fm-two">
        {choose("zone", "Zona horaria", [
          "Ciudad de México (UTC−6)",
          "Bogotá (UTC−5)",
          "Madrid (UTC+1)",
          "Londres (UTC+0)",
        ])}
        {choose("retention", "Conservar expedientes cerrados", [
          "5 años",
          "10 años",
          "Siempre",
        ])}
      </div>
      <SelectField
        label="Idioma predeterminado del despacho"
        value={data.language}
        disabled={!admin}
        onChange={(e) => change({ language: e.target.value })}
        options={[
          ["es-MX", "Español (México)"],
          ["es-ES", "Español (España)"],
          ["en-GB", "English (UK)"],
          ["pt-BR", "Português (Brasil)"],
        ]}
        help="Para expedientes y documentos nuevos. Cada expediente puede tener otro idioma de trabajo."
      />
      <p className="fm-domain">
        <BadgeCheck aria-hidden="true" />
        {data.domain ? (
          <>
            <b>Dominio verificado</b>
            <span>
              {data.domain} · sin invitación, este correo entra como miembro
            </span>
          </>
        ) : (
          <>
            <b>Sin dominio verificado</b>
            <span>Los correos públicos no verifican un despacho.</span>
          </>
        )}
      </p>
      <fieldset className="fm-agent" disabled={!admin}>
        <legend>Agente</legend>
        <Note>
          Qué puede hacer sin preguntar. Aplica a todo el equipo; solo un
          administrador puede cambiarlo.
        </Note>
        {(
          [
            [
              "ask",
              "Preguntar siempre antes de actuar",
              "Lee y propone. Guardar un cambio, crear un plazo, enviar o compartir: te muestra qué sucederá y espera tu confirmación.",
            ],
            [
              "matter",
              "Actuar solo dentro del expediente y preguntar antes de enviar o compartir",
              "Guarda borradores, versiones y plazos del expediente sin preguntar. Queda registrado y puedes deshacerlo.",
            ],
          ] as const
        ).map(([value, label, about]) => (
          <div key={value} data-on={data.autonomy === value || undefined}>
            <Radio
              label={label}
              name="autonomy"
              checked={data.autonomy === value}
              onChange={() => change({ autonomy: value })}
            />
            <small>{about}</small>
            {value === "ask" && <b>Predeterminado</b>}
          </div>
        ))}
        <p>
          <Lock aria-hidden="true" />
          Enviar algo fuera del despacho siempre pide confirmación, en cualquier
          opción.
        </p>
      </fieldset>
    </>
  );
}

const marks = {
  full: [CircleCheck, "Cubierto"],
  partial: [CircleAlert, "Parcial"],
  none: [CircleDashed, "Sin cobertura"],
} as const;
const Mark = ({ cover: [state, when] }: { cover: [Cover, string] }) => {
  const [Icon, label] = marks[state];
  return (
    <span className="fm-cover" data-cover={state}>
      <span>
        <Icon aria-hidden="true" />
        {label}
      </span>
      <small>{when}</small>
    </span>
  );
};

function Coverage({ firm }: { firm: Firm }) {
  const [editing, edit] = useState(false);
  const { areas } = firm.data;
  return (
    <>
      <header className="fm-head">
        <div>
          <h2>Jurisdicciones y materias</h2>
          <Note>
            Lo que el agente puede calcular y citar en cada lugar. Donde no hay
            cobertura no calcula ni toma reglas de otro país.
          </Note>
        </div>
        <Button
          icon={Plus}
          disabled={firm.p.role === "Lector"}
          onClick={() =>
            void requestVendor(
              "jurisdiction",
              "¿Qué jurisdicción necesita el despacho?",
            )
          }
        >
          Agregar jurisdicción
        </Button>
      </header>
      <Grid
        label="Cobertura"
        rows={jurisdictions}
        keyOf={(j) => j.id}
        onRow={(j) => go("/firm/settings/jurisdictions/" + j.id)}
        columns={[
          [
            "Jurisdicción · idioma, moneda, zona",
            (j) => (
              <>
                <a href={"/firm/settings/jurisdictions/" + j.id}>{j.name}</a>
                <small>{j.meta}</small>
              </>
            ),
          ],
          ...[
            "Calendario",
            "Reglas de plazos",
            "Estilo de cita",
            "Secreto profesional",
          ].map(
            (
              head,
              i,
            ): [
              string,
              (j: (typeof jurisdictions)[number]) => React.ReactNode,
            ] => [head, (j) => <Mark cover={j.cover[i]!} />],
          ),
        ]}
      />
      <div className="fm-areas">
        <div>
          <h3>Áreas de práctica · {areas.length}</h3>
          <Note>{areas.join(", ")}</Note>
        </div>
        <Button
          variant="ghost"
          icon={Pencil}
          disabled={!firm.admin}
          onClick={() => edit(true)}
        >
          Editar áreas
        </Button>
      </div>
      {editing && <Areas firm={firm} close={() => edit(false)} />}
    </>
  );
}

const reportError = (place: string) =>
  void requestVendor("error", `¿Qué está mal en ${place}?`);

function RuleForm({
  firm,
  place,
  forums,
  close,
}: {
  firm: Firm;
  place: string;
  forums: string[];
  close: () => void;
}) {
  const [name, rename] = useState("");
  const [how, count] = useState("");
  const [forum, pick] = useState(forums.at(-1) ?? "");
  const [source, cite] = useState("");
  const [today] = useState(() => shortDay(Date.now()));
  return (
    <Modal title="Nueva regla propia" exit={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const rule = {
            jurisdiction: place,
            name: forum ? `${forum} · ${name}` : name,
            how,
            source,
          };
          if (await firm.act({ type: "rule", ...rule })) close();
        }}
      >
        <SelectField
          label="Tipo"
          value="rule"
          onChange={() => {}}
          options={[["rule", "Regla de plazo (o día inhábil del despacho)"]]}
        />
        {forums.length > 0 && (
          <SelectField
            label="Foro"
            value={forum}
            onChange={(e) => pick(e.target.value)}
            options={forums}
          />
        )}
        <TextField
          label="Nombre"
          value={name}
          onChange={(e) => rename(e.target.value)}
          required
        />
        <TextField
          label="Cómo se calcula"
          value={how}
          onChange={(e) => count(e.target.value)}
          required
        />
        <TextField
          label="Fuente"
          value={source}
          onChange={(e) => cite(e.target.value)}
          required
        />
        <Note>
          Se guardará como «Propia del despacho» · {firm.me?.name} · {today}.
          Galeeuz no la verifica; las fechas calculadas con ella lo indican.
        </Note>
        <div className="fm-foot">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Guardar regla
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Jurisdiction({ firm, id }: { firm: Firm; id: string }) {
  const [adding, add] = useState(false);
  const [year, show] = useState<{ date: string; name: string }[]>();
  const j = jurisdictions.find((x) => x.id === id);
  if (!j) return <NotFound />;
  const own = firm.data.rules.filter((r) => r.jurisdiction === id);
  return (
    <>
      <Header
        title={j.name}
        crumbs={[["Jurisdicciones", "/firm/settings/jurisdictions"], [j.name]]}
      />
      <div className="fm-place">
        <div>
          {j.gap && (
            <div className="fm-warn">
              <CircleAlert aria-hidden="true" />
              <p>{j.gap}</p>
              <Button
                disabled={firm.p.role === "Lector"}
                onClick={() =>
                  void requestVendor(
                    "coverage",
                    `Pedir a Galeeuz la cobertura de ${j.name}`,
                    j.name,
                  )
                }
              >
                Solicitar cobertura
              </Button>
            </div>
          )}
          <h2>Calendario de días inhábiles</h2>
          <Note>
            Mantenido por Galeeuz · {j.cover[0]![1]}. Dato de ejemplo.
          </Note>
          <ul className="fm-pairs">
            {j.holidays.map(([date, what]) => (
              <li key={date}>
                <span>{date}</span>
                <span>{what}</span>
              </li>
            ))}
          </ul>
          {!j.holidays.length && <Note>Calendario no publicado aquí.</Note>}
          {j.holidays.length > 0 && (
            <Button
              variant="link"
              disabled={!firmPort.holidays}
              onClick={() =>
                void firmPort.holidays!(j.id, 2027).then(show, (error) =>
                  toast(errorMessage(error)),
                )
              }
            >
              Ver el calendario 2027 completo
            </Button>
          )}
          <Button
            variant="link"
            disabled={firm.p.role === "Lector"}
            onClick={() => reportError(j.name)}
          >
            Reportar un error
          </Button>
          {j.holidays.length > 0 && !firmPort.holidays && (
            <Note>El calendario completo aún no está conectado.</Note>
          )}
          {year && (
            <Modal
              title={`Días inhábiles 2027 · ${j.name}`}
              exit={() => show(undefined)}
            >
              <ul className="fm-pairs">
                {year.map((d) => (
                  <li key={d.date + d.name}>
                    <span>{d.date}</span>
                    <span>{d.name}</span>
                  </li>
                ))}
              </ul>
            </Modal>
          )}
          <h2>Reglas de plazos por foro</h2>
          <Grid
            label="Reglas de plazos por foro"
            rows={[
              ...j.forums,
              ...own.map((r): [string, string, string] => [
                r.name,
                "—",
                "Propia del despacho · " + firm.who(r.by),
              ]),
            ]}
            keyOf={(f) => f[0]}
            columns={[
              ["Foro", (f) => f[0]],
              ["Versión", (f) => f[1]],
              [
                "Origen",
                (f) =>
                  f[2] || (
                    <span className="fm-cover" data-cover="none">
                      <span>
                        <CircleDashed aria-hidden="true" />
                        Sin regla para este foro
                      </span>
                    </span>
                  ),
              ],
            ]}
          />
          <Note>
            Sin regla no se calcula ninguna fecha: se captura a mano y queda
            marcada como manual.
          </Note>
          <div className="fm-links">
            <Button
              variant="link"
              disabled={!firm.admin}
              onClick={() => add(true)}
            >
              + Añadir regla propia
            </Button>
            <Button
              variant="link"
              disabled={firm.p.role === "Lector"}
              onClick={() => reportError(j.name)}
            >
              Reportar un error
            </Button>
          </div>
        </div>
        <div>
          {j.citation.length > 0 && (
            <>
              <h2>Estilo de cita</h2>
              <Note>
                Cómo cita el agente en escritos para este foro. Mantenido por
                Galeeuz · {j.cover[2]![1]}.
              </Note>
              <blockquote>
                <small>Ejemplo</small>
                {j.citation.map((c) => (
                  <p key={c}>{c}</p>
                ))}
              </blockquote>
            </>
          )}
          <h2>Secreto profesional</h2>
          {j.secrecy ? (
            <>
              <Note>
                Leyenda que se agrega al marcar un documento como confidencial.
              </Note>
              <p className="fm-quote">{j.secrecy}</p>
            </>
          ) : (
            <>
              <Note>
                No hay leyenda verificada para esta jurisdicción. El agente no
                agrega ninguna ni usa la de otro país.
              </Note>
              <span className="fm-cover" data-cover="none">
                <span>
                  <CircleDashed aria-hidden="true" />
                  Sin cobertura
                </span>
              </span>
            </>
          )}
          <h2>Valores por defecto de un expediente nuevo</h2>
          <ul className="fm-pairs" data-split="">
            <li>
              <span>Idioma de trabajo</span>
              <span>{j.language}</span>
            </li>
            <li>
              <span>Moneda</span>
              <span>{j.currency}</span>
            </li>
            <li>
              <span>Zona horaria</span>
              <span>
                {j.id === "cdmx" ? `Ciudad de México (${j.zone})` : j.zone}
              </span>
            </li>
          </ul>
        </div>
      </div>
      {adding && (
        <RuleForm
          firm={firm}
          place={id}
          forums={j.forums.map((f) => f[0])}
          close={() => add(false)}
        />
      )}
    </>
  );
}

const devices = { desktop: Monitor, phone: Smartphone, laptop: Laptop };
const loadSessions = () => auth.sessions();
const loadFactor = () => auth.secondFactor();

/** Everything in the workspace, as one file. The server builds the real one. */
async function exportData() {
  if (
    !(await askText("Exportar los datos del despacho a un archivo", "", true))
  )
    return;
  const items = [];
  let cursor: string | undefined;
  do {
    const page = await repository.list({ cursor, limit: 500 });
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  const prefs = await repository.preferences();
  // Asked again after the wait: the role may have changed. The server repeats it.
  const data = firmOf(items, prefs);
  if (!isAdmin(data, actorOf(data, sessionOf(data, prefs))))
    return toast("Tu permiso para exportar cambió.");
  download("galeeuz.json", JSON.stringify({ items, prefs }, null, 2));
}

function Security({ firm }: { firm: Firm }) {
  const sessions = useLoad(loadSessions);
  const factor = useLoad(loadFactor);
  /** Closes on the server, then reads the list again. */
  const close = (job: Promise<void>) =>
    void job.then(sessions.reload, (error) => toast(errorMessage(error)));
  async function manageFactor() {
    try {
      if (!factor.data?.enabled)
        return location.assign(await auth.enrollSecondFactor());
      if (!(await askText("Desactivar la verificación en dos pasos", "", true)))
        return;
      await auth.disableSecondFactor();
      await factor.reload();
    } catch (error) {
      toast(errorMessage(error));
    }
  }
  const sales = (about: string) => (
    <Button
      disabled={firm.p.role === "Lector"}
      onClick={() =>
        void requestVendor("sales", "Pedir que ventas te contacte", about)
      }
    >
      Hablar con ventas
    </Button>
  );
  const line = (
    title: string,
    about: string,
    end: React.ReactNode,
    tag?: string,
  ) => (
    <div className="fm-row">
      <div>
        <b>
          {title}
          {tag && <span className="fm-tag">{tag}</span>}
        </b>
        <small>{about}</small>
      </div>
      {end}
    </div>
  );
  return (
    <>
      {line(
        "Región de los datos de este espacio",
        "Dónde se guardan y procesan expedientes y documentos. Elegir otra región es del plan A medida.",
        <b>América del Norte</b>,
      )}
      {line(
        "Almacenamiento",
        "Documentos de trabajo del despacho, sin límite fijo (uso razonable).",
        !apiBase && <b>38 GB usados</b>,
      )}
      {line(
        "Restringir un expediente a una región",
        "Ese expediente solo se guardaría y procesaría ahí, aunque el espacio use otra región.",
        sales("Restringir un expediente a una región"),
        "A medida",
      )}
      {line(
        "Inicio de sesión único (SSO)",
        "El equipo entra con el proveedor de identidad del despacho.",
        sales("Inicio de sesión único (SSO)"),
        "A medida",
      )}
      {line(
        "Verificación en dos pasos",
        factor.error ??
          (!factor.data
            ? "Cargando…"
            : (factor.data.enabled
                ? "Activa con aplicación autenticadora" +
                  (factor.data.since
                    ? ` desde ${date(factor.data.since)}.`
                    : ".")
                : "Sin activar.") +
              (factor.data.manageable
                ? ""
                : " Todavía no se puede administrar desde aquí.")),
        <Button
          disabled={!factor.data?.manageable}
          onClick={() => void manageFactor()}
        >
          Administrar
        </Button>,
      )}
      {firm.admin &&
        line(
          "Exportar datos del despacho",
          "Expedientes, documentos y actividad en un archivo JSON, sin cifrar. Se descarga al momento.",
          <Button onClick={() => void exportData()}>
            Solicitar exportación
          </Button>,
        )}
      {firm.admin &&
        line(
          "Registro de auditoría",
          "Quién hizo qué, cuándo y en qué expediente.",
          <Button
            variant="ghost"
            icon={ArrowRight}
            onClick={() => go("/firm/audit")}
          >
            Abrir registro
          </Button>,
        )}
      <section className="fm-list fm-sessions">
        <h3>
          Sesiones activas
          <Button
            variant="link"
            className="fm-danger"
            disabled={!sessions.data?.some((s) => !s.current)}
            onClick={() => close(auth.closeOtherSessions())}
          >
            Cerrar las demás sesiones
          </Button>
        </h3>
        {sessions.error && (
          <p role="alert">
            {sessions.error}{" "}
            <Button variant="link" onClick={sessions.retry}>
              Reintentar
            </Button>
          </p>
        )}
        {sessions.data?.map((s) => {
          const Icon = devices[s.device] ?? Monitor;
          return (
            <div key={s.id}>
              <Icon aria-hidden="true" />
              <span>
                <b>{s.name}</b>
                <small>{s.where}</small>
              </span>
              {!s.current && (
                <Button
                  variant="link"
                  onClick={() => close(auth.closeSession(s.id))}
                >
                  Cerrar
                </Button>
              )}
            </div>
          );
        })}
      </section>
    </>
  );
}

export function Settings({
  firm,
  id = "profile",
  sub,
}: {
  firm: Firm;
  id?: string;
  sub?: string;
}) {
  if (id === "jurisdictions" && sub)
    return <Jurisdiction firm={firm} id={sub} />;
  const key = id === "usage" ? "plan" : id;
  const found = sections.find(([k]) => k === key);
  if (!found) return <NotFound />;
  return (
    <div className="fm-settings" data-section={key}>
      <nav aria-label="Ajustes">
        {sections
          .filter(([k]) => !firm.outsider || k === "profile")
          .map(([k, label]) => (
            <a
              key={k}
              href={"/firm/settings/" + k}
              aria-current={k === key ? "page" : undefined}
            >
              {label}
            </a>
          ))}
      </nav>
      <div>
        {key !== "jurisdictions" && key !== "plan" && (
          <header className="fm-head">
            <h2>{found[1]}</h2>
            <Saved />
          </header>
        )}
        {key === "profile" && <Profile firm={firm} />}
        {key === "firm" && <FirmSection firm={firm} />}
        {key === "jurisdictions" && <Coverage firm={firm} />}
        {key === "security" && <Security firm={firm} />}
        {key === "plan" && <PlanPage />}
      </div>
    </div>
  );
}

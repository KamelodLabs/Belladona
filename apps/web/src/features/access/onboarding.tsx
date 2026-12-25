import { Check, Pencil, Plus, Upload } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, IconButton, SelectField } from "@/shared/ui";
import { useCall } from "@/shared/use-load";
import { useFirm } from "../firm";
import { apiBase } from "../overview/config";
import { go, prefs } from "../overview/store";
import { enqueue, Uploads } from "../overview/uploads";
import { Redirect } from "./layout";
import { firstUseChanges, type FirstUse } from "./model";

const places = [
  "México · Ciudad de México",
  "México · federal",
  "España",
  "Colombia",
  "Inglaterra y Gales",
  "Unión Europea · EUIPO",
];
const practices = [
  "Mercantil",
  "Corporativo",
  "Litigio",
  "Arbitraje",
  "Laboral",
  "Propiedad intelectual",
  "Fiscal",
];
// Example content: in the product the server reads it from the document.
const learned: [string, string, number][] = [
  ["Parte que representan", "Arrendatario", 1],
  ["Ley aplicable", "México · Ciudad de México", 16],
  ["Moneda", "MXN", 4],
  ["Preaviso de terminación", "60 días naturales", 7],
];

export function Onboarding() {
  const firm = useFirm();
  const [chosen, setChosen] = useState<FirstUse>(() => ({
    jurisdictions:
      firm.p.jurisdictions?.split("\n").filter(Boolean) ?? places.slice(0, 3),
    areas: practices.slice(0, 3),
    language: firm.data.language,
    currency: firm.p.currency || "MXN",
    // Example content: a server reads the document before anything is shown.
    ...(!apiBase && {
      learned: firm.p.learned?.split("\n") ?? learned.map(([, v]) => v),
    }),
  }));
  // Undefined until "Otra" is pressed.
  const [other, setOther] = useState<string>();
  const [skipped, setSkipped] = useState<number[]>([]);
  const { busy, run } = useCall();
  // Only who administers the firm prepares it; `run` refuses the rest too.
  if (!firm.admin) return <Redirect to="/" />;

  // Each command waits for the server; a refusal stays on this page.
  const save = async () => {
    const changes = firstUseChanges(chosen, skipped, firm.data.areas);
    if (changes.language && changes.language !== firm.data.language)
      if (
        !(await firm.act({
          type: "firm",
          values: { language: changes.language },
        }))
      )
        return;
    for (const name of changes.areas)
      if (!(await firm.act({ type: "area", name }))) return;
    if (Object.keys(changes.prefs).length) prefs(changes.prefs);
    go("/");
  };
  function addArea() {
    const name = other?.trim();
    if (name)
      setChosen((was) => ({
        ...was,
        areas: [...new Set([...was.areas, name])],
      }));
    setOther(undefined);
  }
  const step = (n: number, title: string, about: string, body: ReactNode) => (
    <section className="ac-step" aria-labelledby={"ac-step-" + n}>
      <span aria-hidden="true">{n}</span>
      <div>
        <header>
          <h2 id={"ac-step-" + n}>{title}</h2>
          <Button
            variant="ghost"
            size="compact"
            aria-label={"Omitir " + title}
            aria-pressed={skipped.includes(n)}
            onClick={() =>
              setSkipped(
                skipped.includes(n)
                  ? skipped.filter((s) => s !== n)
                  : [...skipped, n],
              )
            }
          >
            {skipped.includes(n) ? "Omitido" : "Omitir"}
          </Button>
        </header>
        <p>{about}</p>
        {body}
      </div>
    </section>
  );
  const chips = (
    key: "jurisdictions" | "areas",
    label: string,
    all: string[],
    add: ReactNode,
  ) => (
    <div className="ac-chips" role="group" aria-label={label}>
      {[...new Set([...all, ...chosen[key]])].map((name) => {
        const on = chosen[key].includes(name);
        const Icon = on ? Check : Plus;
        return (
          <button
            type="button"
            key={name}
            aria-pressed={on}
            onClick={() =>
              setChosen({
                ...chosen,
                [key]: on
                  ? chosen[key].filter((x) => x !== name)
                  : [...chosen[key], name],
              })
            }
          >
            <Icon aria-hidden="true" />
            {name}
          </button>
        );
      })}
      {add}
    </div>
  );

  return (
    <main id="main-content" className="ac-prepare">
      <header>
        <b className="ac-wordmark">Galeeuz</b>
        <Button variant="ghost" onClick={() => go("/")}>
          Omitir y entrar
        </Button>
      </header>
      <div>
        <h1>Prepara tu espacio</h1>
        <p className="ac-lead">
          Cuatro pasos para que el agente trabaje con tu derecho y tus
          documentos. Puedes omitir cualquiera y hacerlo después en Despacho. Tu
          prueba de 14 días ya empezó.
        </p>
        {step(
          1,
          "Jurisdicciones",
          "Dónde trabaja el despacho. Define calendarios, plazos y estilo de cita; lo que no tenga cobertura se indica.",
          chips(
            "jurisdictions",
            "Jurisdicciones",
            places,
            <>
              <button type="button" disabled>
                <Plus aria-hidden="true" />
                Otra
              </button>
              <small>Las demás jurisdicciones aún no están disponibles.</small>
            </>,
          ),
        )}
        {step(
          2,
          "Áreas de práctica",
          "Ordenan expedientes, playbooks y plantillas.",
          chips(
            "areas",
            "Áreas de práctica",
            practices,
            other === undefined ? (
              <button type="button" onClick={() => setOther("")}>
                <Plus aria-hidden="true" />
                Otra
              </button>
            ) : (
              <input
                className="ui-field-box"
                aria-label="Otra área"
                autoFocus
                value={other}
                onChange={(e) => setOther(e.target.value)}
                onBlur={() => addArea()}
                onKeyDown={(e) => e.key === "Enter" && addArea()}
              />
            ),
          ),
        )}
        {step(
          3,
          "Idiomas y moneda",
          "Valores de un expediente nuevo; cada expediente puede usar otros.",
          <div className="ac-two">
            <SelectField
              label="Idioma predeterminado del despacho"
              value={chosen.language}
              options={[
                ["es-MX", "Español"],
                ["es-ES", "Español (España)"],
                ["en-GB", "English (UK)"],
                ["pt-BR", "Português (Brasil)"],
              ]}
              onChange={(e) =>
                setChosen({ ...chosen, language: e.target.value })
              }
            />
            <SelectField
              label="Moneda"
              value={chosen.currency}
              options={["MXN", "USD", "EUR", "COP", "GBP"]}
              onChange={(e) =>
                setChosen({ ...chosen, currency: e.target.value })
              }
            />
          </div>,
        )}
        {step(
          4,
          "Documentos de referencia",
          "Suelta un contrato firmado o una plantilla que ya uses. Verás lo que se aprendió como datos que puedes corregir.",
          <>
            <label
              className="ac-drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                enqueue([...e.dataTransfer.files]);
              }}
            >
              <Upload aria-hidden="true" />
              Suelta otro archivo o elígelo desde tu equipo
              <input
                type="file"
                multiple
                onChange={(e) => {
                  enqueue([...(e.target.files ?? [])]);
                  e.target.value = "";
                }}
              />
            </label>
            {chosen.learned && (
              <Learned
                values={chosen.learned}
                change={(learned) => setChosen({ ...chosen, learned })}
              />
            )}
          </>,
        )}
        <Button
          variant="primary"
          className="ac-save"
          loading={busy}
          onClick={() => void run(save)}
        >
          Guardar y entrar
        </Button>
      </div>
      <Uploads />
    </main>
  );
}

function Learned({
  values,
  change,
}: {
  values: string[];
  change: (values: string[]) => void;
}) {
  const [editing, setEditing] = useState<number>();
  return (
    <div className="ac-learned">
      <b>Contrato de arrendamiento Plaza Reforma.pdf · por revisar</b>
      <dl>
        {learned.map(([name, , page], i) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              {editing === i ? (
                <input
                  className="ui-field-box"
                  aria-label={name}
                  autoFocus
                  value={values[i]}
                  onChange={(e) =>
                    change(
                      values.map((v, at) => (at === i ? e.target.value : v)),
                    )
                  }
                  onBlur={() => setEditing(undefined)}
                  onKeyDown={(e) => e.key === "Enter" && setEditing(undefined)}
                />
              ) : (
                values[i]
              )}
            </dd>
            <dd>pág. {page}</dd>
            <dd>
              <IconButton
                label={"Corregir " + name}
                icon={Pencil}
                size="compact"
                onClick={() => setEditing(i)}
              />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

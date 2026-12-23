import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button, Modal, SegmentedControl, SelectField } from "../../shared/ui";
import type { Convention, Matter } from "../../contracts";
import { sizes, type Paper } from "../overview/paper";
import { numberings, type Rewrite } from "./numbering";
import { formatField } from "../overview/legal-fields";

const languages = [
  ["es-MX", "Español (México)"],
  ["es-ES", "Español (España)"],
  ["en-GB", "English (United Kingdom)"],
  ["pt-BR", "Português (Brasil)"],
] as const;
const currencies = ["MXN", "USD", "EUR", "GBP"] as const;

/** A document that has never said writes as its matter does. */
export const conventionOf = (
  chosen?: Convention,
  matter?: Matter,
): Convention =>
  chosen ?? {
    language:
      languages.find(([code]) => code === matter?.language)?.[0] ?? "es-MX",
    numbering: "ordinal",
    dates: "long",
    currency: currencies.find((c) => c === matter?.currency) ?? "MXN",
  };

export function FormatDialog({
  size,
  convention,
  matter,
  writable,
  preview,
  apply,
  close,
}: {
  size: Paper["size"];
  convention: Convention;
  matter?: Matter;
  writable: boolean;
  /** What a change of numbering would rewrite in the text. */
  preview: (numbering: Convention["numbering"]) => Rewrite[];
  /** `rewrites` is the list the person was shown. */
  apply: (
    size: Paper["size"],
    convention: Convention,
    rewrites: Rewrite[],
  ) => void;
  close: () => void;
}) {
  const [chosen, set] = useState(convention);
  const [paper, choose] = useState(size);
  const [listed, list] = useState(false);
  const [looking, look] = useState(false);
  const rewrites =
    chosen.numbering === convention.numbering ? [] : preview(chosen.numbering);
  const numbering = numberings.find(([key]) => key === chosen.numbering)!;
  const date = (dateStyle: Convention["dates"]) =>
    formatField({
      name: "Fecha",
      kind: "date",
      value: "2029-03-14",
      dateStyle,
      locale: chosen.language,
    })!;
  const money = (currency: Convention["currency"]) =>
    currency +
    " · " +
    formatField({
      name: "Importe",
      kind: "currency",
      value: "196100.00",
      currency,
      locale: chosen.language,
    });
  return (
    <Modal title="Formato del documento" exit={close}>
      <div className="ed-doc-format">
        {matter && (
          <p>
            Tomado del expediente {matter.name} (
            {[
              matter.place?.split(/[·,]/)[0]?.trim(),
              conventionOf(undefined, matter).language.startsWith("es")
                ? "español"
                : "",
              matter.currency,
            ]
              .filter(Boolean)
              .join(", ")}
            ).
          </p>
        )}
        {looking ? (
          <>
            <h3>Vista previa</h3>
            {rewrites.length ? (
              <ul className="ed-rewrites">
                {rewrites.map((r) => (
                  <li key={r.from}>
                    <del>{r.before}</del> → <ins>{r.after}</ins>
                  </li>
                ))}
              </ul>
            ) : (
              <p>El texto no cambia.</p>
            )}
          </>
        ) : (
          <fieldset disabled={!writable}>
            <SelectField
              label="Idioma del documento"
              value={chosen.language}
              options={languages.map(([v, t]): [string, string] => [v, t])}
              onChange={(e) =>
                set({
                  ...chosen,
                  language: e.target.value as Convention["language"],
                })
              }
            />
            <div className="ed-numbering">
              <span id="ed-numbering">Convención de numeración</span>
              <button
                type="button"
                className="ed-picked ui-field-box"
                aria-labelledby="ed-numbering ed-numbering-value"
                aria-expanded={listed}
                onClick={() => list(!listed)}
              >
                <span id="ed-numbering-value">
                  {numbering[1]} ({numbering[2]})
                </span>
                <ChevronDown aria-hidden="true" />
              </button>
              {listed && (
                <div role="radiogroup" aria-labelledby="ed-numbering">
                  {numberings.map(([key, name, sample]) => (
                    <label key={key}>
                      <input
                        type="radio"
                        name="numbering"
                        checked={chosen.numbering === key}
                        onChange={() => set({ ...chosen, numbering: key })}
                      />
                      <b>{name}</b>
                      <small>{sample}</small>
                      {chosen.numbering === key && <Check aria-hidden="true" />}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <SelectField
              label="Formato de fecha"
              value={chosen.dates}
              options={(["long", "medium", "short"] as const).map(
                (k): [string, string] => [k, date(k)],
              )}
              onChange={(e) =>
                set({ ...chosen, dates: e.target.value as Convention["dates"] })
              }
            />
            <SelectField
              label="Moneda y números"
              value={chosen.currency}
              options={currencies.map((c): [string, string] => [c, money(c)])}
              onChange={(e) =>
                set({
                  ...chosen,
                  currency: e.target.value as Convention["currency"],
                })
              }
            />
            <div className="ed-paper">
              <span>Tamaño de página</span>
              <SegmentedControl
                label="Tamaño de página"
                value={paper}
                options={Object.keys(sizes).map((s): [string, string] => [
                  s,
                  s,
                ])}
                onChange={(v) => choose(v as Paper["size"])}
              />
            </div>
            <p>
              Al cambiar la convención se renumeran cláusulas y referencias
              cruzadas. Verás una vista previa antes de aplicar.
            </p>
          </fieldset>
        )}
        <div className="ed-actions">
          <Button variant="ghost" onClick={looking ? () => look(false) : close}>
            {looking ? "Volver" : "Cancelar"}
          </Button>
          <Button
            variant="primary"
            disabled={!writable}
            onClick={() =>
              looking ? apply(paper, chosen, rewrites) : look(true)
            }
          >
            {looking ? "Aplicar" : "Ver vista previa"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

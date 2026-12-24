/** A new date from a sentence (`H39THL`, `fR8bi`). */
import {
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  CircleSlash,
  Landmark,
  PencilLine,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import type { Matter, Task } from "../../contracts";
import { Button, SelectField, TextField, usePanelLayer } from "@/shared/ui";
import { row } from "../overview/model";
import { go, toast } from "../overview/store";
import { write, type Ctx } from "./actions";
import {
  canWrite,
  dayMonth,
  fullDay,
  parseSentence,
  parseTyped,
  shortDay,
  types,
} from "./model";
import { placeLong, safeUrl } from "./parts";
import type { ForumRules } from "./stored";

const now = () => Date.now();

const reminderChoices: [string, string][] = [
  ["3,1", "3 días y 1 día antes"],
  ["1", "1 día antes"],
  ["", "Sin recordatorio"],
];

export function CreateDeadline({
  matters,
  members,
  forums,
  ctx,
  me,
  today,
  matter: fixed,
  zone,
  onClose,
}: {
  matters: Matter[];
  members: string[];
  forums: ForumRules[];
  ctx: Ctx;
  me: string;
  today: string;
  matter?: string;
  zone: string;
  onClose: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  usePanelLayer(input, onClose);
  const [sentence, say] = useState("");
  const [chosen, set] = useState<Record<string, string>>({});
  const [listOpen, list] = useState(true);
  const change = (key: string, value: string) =>
    set((c) => ({ ...c, [key]: value }));
  const writable = matters.filter((m) => canWrite(ctx.p, m));
  const read = parseSentence(sentence, writable, today);
  const type = chosen.type ?? read.type;
  const matter = writable.find(
    (m) => m.id === (chosen.matter ?? read.matter ?? fixed),
  );
  const legal = type === "Plazo procesal";
  const forum = forums.find((f) => f.matter === matter?.id);
  const typed = chosen.day ?? (read.day ? fullDay(read.day) : "");
  const trigger = parseTyped(typed, today);
  const rule =
    forum?.rules.find((r) => r.id === chosen.rule) ?? forum?.rules[0];
  // The answer of the server for that day; nothing is counted here.
  const result = legal && trigger ? rule?.results[trigger] : undefined;
  const manualDay = chosen.due ? parseTyped(chosen.due, today) : undefined;
  const day = result?.day ?? (legal ? manualDay : (manualDay ?? trigger));
  const owner = chosen.owner ?? matter?.owner ?? me;
  const reminders = (chosen.reminders ?? "3,1")
    .split(",")
    .filter(Boolean)
    .map(Number);
  const name = sentence.split(",")[0]!.trim();
  const ready =
    !!name &&
    canWrite(ctx.p, matter) &&
    (!legal || !!matter) &&
    !(chosen.due && !manualDay);
  function create() {
    if (!ready) return;
    const source = result ? "calculated" : day ? "manual" : "no_rule";
    const task: Task = {
      ...row("task", name, {
        ...(matter && { matter: matter.id }),
        ...(day && { date: day }),
        owner,
        tag: type,
        zone,
        status: "Pendiente",
      }),
      // What a person typed is confirmed; what was calculated is a proposal.
      confirmed: source !== "calculated",
      deadline: {
        source,
        ...(matter?.place && { place: matter.place }),
        reminders,
        ...(result
          ? {
              label: "desde notificación " + dayMonth(trigger),
              proposed: { by: me, at: now() },
            }
          : { confirmedBy: { by: me, at: now() } }),
      },
    };
    if (write(ctx, [task], "Plazo creado")) onClose();
  }
  const foro = matter
    ? [matter.tribunal ?? matter.venue, placeLong(matter.place)]
        .filter(Boolean)
        .join(" · ")
    : "";
  return (
    <form
      role="dialog"
      aria-labelledby={id}
      className="ag-create"
      onSubmit={(e) => {
        e.preventDefault();
        create();
      }}
    >
      <h2 id={id} className="visually-hidden">
        Nuevo plazo
      </h2>
      <input
        ref={input}
        className="ui-field-box ag-sentence"
        aria-label="Describe la fecha"
        placeholder="Contestación de demanda, notificada 5 ene"
        value={sentence}
        onChange={(e) => say(e.target.value)}
      />
      {sentence.trim() && (
        <div className="ag-understood">
          <span>Entendido:</span>
          <b>
            <Landmark aria-hidden="true" />
            <select
              aria-label="Tipo"
              value={type}
              onChange={(e) => change("type", e.target.value)}
            >
              {types.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </b>
          {trigger && (
            <b>
              <Calendar aria-hidden="true" />
              {fullDay(trigger)}
            </b>
          )}
          {matter && (
            <b>
              <Briefcase aria-hidden="true" />
              {matter.name}
            </b>
          )}
        </div>
      )}
      <SelectField
        label="Expediente"
        value={matter?.id ?? ""}
        onChange={(e) => change("matter", e.target.value)}
        options={[
          ["", "Sin expediente"],
          ...writable.map((m): [string, string] => [
            m.id,
            [m.name, m.folio].filter(Boolean).join(" · "),
          ]),
        ]}
        help={foro ? "Foro del expediente: " + foro : undefined}
      />
      <div className="ag-pair" data-wide={legal || undefined}>
        {legal && (
          <SelectField
            label="Disparador"
            value={forum?.trigger ?? "Notificación"}
            onChange={() => {}}
            options={[forum?.trigger ?? "Notificación"]}
          />
        )}
        <TextField
          label="Fecha"
          value={typed}
          placeholder="5 ene 2027"
          onChange={(e) => change("day", e.target.value)}
        />
      </div>
      {legal && !!forum?.rules.length && (
        <div className="ag-rules">
          <span className="ui-field-label">
            Regla del foro ({forum.rules.length} para este disparador)
          </span>
          <button
            type="button"
            className="ui-field-box"
            aria-expanded={listOpen}
            onClick={() => list(!listOpen)}
          >
            {rule!.label}
            <ChevronDown aria-hidden="true" />
          </button>
          {listOpen && (
            <ul aria-label="Reglas del foro">
              {forum.rules.map((r) => (
                <li key={r.id} data-on={r.id === rule!.id || undefined}>
                  <button
                    type="button"
                    aria-pressed={r.id === rule!.id}
                    onClick={() => change("rule", r.id)}
                  >
                    {r.label}
                  </button>
                  {safeUrl(r.source) && (
                    <a
                      href={safeUrl(r.source)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      fuente ↗
                    </a>
                  )}
                  {r.id === rule!.id && <Check aria-hidden="true" />}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {result && (
        <div className="ag-proposal" role="status">
          <b>
            Fecha propuesta: {shortDay(result.day)} {result.day.slice(0, 4)}
          </b>
          <p>
            {result.note} {forum!.calendar}
          </p>
        </div>
      )}
      {legal && matter && !forum?.rules.length && (
        <div className="ag-nocover" role="status">
          <b>
            <CircleSlash aria-hidden="true" />
            Sin regla para este foro
          </b>
          <p>
            No se calculará una fecha. Puedes fijarla a mano; quedará marcada
            como Manual y no se recalculará.
          </p>
          <button
            type="button"
            onClick={() => {
              go("/firm/settings/jurisdictions");
              toast("Pide la cobertura en Jurisdicciones y materias.");
            }}
          >
            Pedir cobertura ↗
          </button>
        </div>
      )}
      {!result && (legal || !trigger) && (
        <TextField
          label={legal ? "Fecha de vencimiento (manual)" : "Vence"}
          value={chosen.due ?? ""}
          placeholder="25 ene 2027"
          error={
            chosen.due && !manualDay ? "Escribe una fecha válida" : undefined
          }
          onChange={(e) => change("due", e.target.value)}
        />
      )}
      <div className="ag-pair">
        <SelectField
          label="Responsable"
          value={owner}
          onChange={(e) => change("owner", e.target.value)}
          options={members}
        />
        <SelectField
          label="Recordatorio"
          value={chosen.reminders ?? "3,1"}
          onChange={(e) => change("reminders", e.target.value)}
          options={reminderChoices}
        />
      </div>
      <div className="ag-create-foot">
        <span>
          <PencilLine aria-hidden="true" />
          {result ? "Quedará Propuesto" : "Se guardará como Manual"}
        </span>
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" disabled={!ready}>
          Crear plazo
        </Button>
      </div>
    </form>
  );
}

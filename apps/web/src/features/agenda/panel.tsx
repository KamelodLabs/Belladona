/** One date with how it was calculated (`ur25t`, `fc0tV`). */
import {
  Bell,
  Check,
  CircleCheck,
  CircleDashed,
  CircleSlash,
  Ellipsis,
  PencilLine,
  Plus,
  Ruler,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import type { Matter, Task } from "../../contracts";
import {
  Avatar,
  Button,
  FieldRows,
  IconButton,
  Menu,
  MenuItem,
  usePanelLayer,
} from "@/shared/ui";
import { requestVendor } from "../firm/request-vendor";
import { extension } from "../matters";
import type { Item } from "../overview/model";
import { askText, go, inspect, toast } from "../overview/store";
import { write, type Ctx } from "./actions";
import {
  canWrite,
  confirm,
  dayMonth,
  fullDay,
  manual,
  parseTyped,
  shortDay,
  when,
  type When,
  passageHref,
} from "./model";
import { placeLong, safeUrl, TypeIcon } from "./parts";

const counting = {
  business_days: "Días hábiles",
  calendar_days: "Días naturales",
  months: "Meses",
  years: "Años",
};

const moment = (at: number, zone: string) => {
  const w = when({ date: "2000-01-01T00:00", instant: at, zone }, zone);
  return fullDay(w.day) + ", " + w.time;
};

/** `9, 10 y 16 ene (motivo)`. */
function days(list: string[], reason: string) {
  const out = list.map(dayMonth);
  const [last, month] = (out.at(-1) ?? "").split(" ");
  const numbers = out.map((d) => d.split(" ")[0]!);
  const same = out.every((d) => d.endsWith(" " + month));
  const text = same
    ? (numbers.length > 1 ? numbers.slice(0, -1).join(", ") + " y " : "") +
      last +
      " " +
      month
    : out.join(", ");
  return `${text} (${reason})`;
}

const Source = ({ url, children }: { url?: string; children: ReactNode }) =>
  safeUrl(url) ? (
    <a href={safeUrl(url)} target="_blank" rel="noopener noreferrer">
      {children} ↗
    </a>
  ) : (
    <>{children}</>
  );

function Trace({ task }: { task: Task }) {
  const t = task.deadline!.trace!;
  const total = t.excluded.reduce((n, x) => n + x.days.length, 0);
  const rows: [string, ReactNode][] = [
    ["Disparador", `${t.trigger.label} · ${fullDay(t.trigger.day)}`],
  ];
  if (t.effective)
    rows.push([
      "Surte efectos",
      `${dayMonth(t.effective.day)} · se cuenta desde el ${dayMonth(t.effective.from)}`,
    ]);
  rows.push(
    [
      "Regla",
      <>
        {t.rule.label}
        <span className="ag-link">
          <Source url={t.rule.url}>{t.rule.source} · fuente</Source>
        </span>
      </>,
    ],
    [
      "Calendario",
      <>
        {t.calendar.label}
        <small>
          Verificado el {fullDay(t.calendar.verifiedAt)}
          {safeUrl(t.calendar.url) && (
            <>
              {" · "}
              <Source url={t.calendar.url}>fuente</Source>
            </>
          )}
        </small>
      </>,
    ],
    [
      "Cuenta en",
      <>
        {counting[t.counting]}
        {t.countingNote && <small>{t.countingNote}</small>}
      </>,
    ],
  );
  if (t.lastDay)
    rows.push([
      "Último día",
      <>
        {t.lastDay.rule}
        <small>{t.lastDay.note}</small>
      </>,
    ]);
  if (total)
    rows.push([
      "No contados",
      t.excluded.map((x, i) => (
        <span key={x.reason} className="ag-line">
          {i === 0 && `${total} días: `}
          {days(x.days, x.reason)}
        </span>
      )),
    ]);
  return (
    <>
      <div className="ag-how">
        <h3>Cómo se calculó</h3>
        <span className="ag-source" data-source="calculated">
          <Ruler aria-hidden="true" />
          Calculado
        </span>
      </div>
      <FieldRows rows={rows} />
      {t.quote && (
        <blockquote className="ag-quote">
          <p>“{t.quote.text}”</p>
          <button
            type="button"
            onClick={() =>
              go(passageHref(t.quote!.docId, t.quote!.page, t.quote!.text))
            }
          >
            <b>{t.quote.number}</b>
            {t.quote.document} · pág. {t.quote.page}
          </button>
        </blockquote>
      )}
    </>
  );
}

function History({ task, zone }: { task: Task; zone: string }) {
  const { proposed, confirmedBy } = task.deadline ?? {};
  return (
    <dl className="ag-history">
      {proposed && (
        <div>
          <dt>
            <CircleDashed aria-hidden="true" />
            Propuesto
          </dt>
          <dd>
            {proposed.by} · {moment(proposed.at, zone)}
          </dd>
        </div>
      )}
      {task.confirmed !== false && confirmedBy && (
        <div data-done>
          <dt>
            <CircleCheck aria-hidden="true" />
            Confirmado
          </dt>
          <dd>
            {confirmedBy.by} · {moment(confirmedBy.at, zone)}
          </dd>
        </div>
      )}
    </dl>
  );
}

function ManualDate({
  today,
  save,
  cancel,
}: {
  today: string;
  save: (day: string) => void;
  cancel: () => void;
}) {
  const [error, fail] = useState(false);
  return (
    <form
      className="ag-manual"
      onSubmit={(e) => {
        e.preventDefault();
        const typed = String(new FormData(e.currentTarget).get("day"));
        const day = parseTyped(typed, today);
        if (day) save(day);
        else fail(true);
      }}
    >
      <input
        className="ui-field-box"
        name="day"
        autoFocus
        aria-label="Fecha manual"
        aria-invalid={error || undefined}
        placeholder="28 ene 2027"
      />
      <Button type="submit">Guardar fecha</Button>
      <Button variant="ghost" onClick={cancel}>
        Cancelar
      </Button>
      {error && <p role="alert">Escribe una fecha como 28 ene 2027.</p>}
    </form>
  );
}

export function DeadlinePanel({
  task,
  matter,
  docs,
  members,
  ctx,
  me,
  zone,
  today,
  onClose,
}: {
  task: Task;
  matter?: Matter;
  docs: Item[];
  members: string[];
  ctx: Ctx;
  me: string;
  zone: string;
  today: string;
  onClose: () => void;
}) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  usePanelLayer(heading, onClose);
  const [editing, edit] = useState(false);
  const d = task.deadline;
  const at: When = when(task, zone);
  const allowed = canWrite(ctx.p, matter);
  const linked = docs.filter((x) => task.ids?.includes(x.id));
  const patch = (fields: Partial<Task>, event: string) =>
    write(ctx, [{ ...task, ...fields }], event);
  const facts = (more: Partial<NonNullable<Task["deadline"]>>) => ({
    ...(d ?? { source: "manual" as const }),
    ...more,
  });
  const reminders = d?.reminders ?? [];
  const none = !at.day && d?.source === "no_rule";
  const setDay = (day: string) => {
    write(
      ctx,
      [confirm(manual(task, day), me, Date.now())],
      "Fecha fijada a mano",
    );
    edit(false);
  };
  return (
    <aside className="ui-panel ag-panel" aria-labelledby={id}>
      <div className="ag-panel-head">
        <h2 id={id} ref={heading} tabIndex={-1}>
          <TypeIcon tag={task.tag} />
          {task.tag ?? "Tarea"}
        </h2>
        {allowed && (
          <Menu
            label="Más acciones"
            align="end"
            trigger={(props) => (
              <IconButton label="Más acciones" icon={Ellipsis} {...props} />
            )}
          >
            <MenuItem
              icon={Trash2}
              destructive
              onClick={async () => {
                if (
                  await askText(
                    "¿Mover a la papelera " + task.name + "?",
                    "",
                    true,
                  )
                )
                  if (patch({ trash: true }, "Movido a la papelera")) onClose();
              }}
            >
              Mover a la papelera
            </MenuItem>
          </Menu>
        )}
        <IconButton label="Cerrar" icon={X} onClick={onClose} />
      </div>
      <div className="ag-panel-body">
        <h3 className="ag-title">{task.name}</h3>
        {matter && (
          <p className="ag-sub">
            {[
              matter.name,
              ...(none
                ? [placeLong(d?.place) + ", " + d?.coverage?.authority]
                : [matter.folio, placeLong(d?.place ?? matter.place)]),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        <div className="ag-due" data-ruled={none || undefined}>
          <div>
            <small>Vence</small>
            <strong data-none={!at.day || undefined}>
              {at.day
                ? shortDay(at.day) + " " + at.day.slice(0, 4)
                : "Sin fecha calculada"}
            </strong>
            {at.time && (
              <small>
                {at.time}
                {at.away && ` · ${at.away.time} ${at.away.city}`}
              </small>
            )}
          </div>
          {d?.remaining && at.day && at.day >= today && (
            <p>
              <b>Faltan {d.remaining.businessDays} días hábiles</b>
              <small>{d.remaining.calendarDays} naturales</small>
            </p>
          )}
          {at.day && at.day < today && task.status !== "Hecha" && (
            <p className="ag-late">
              <b>Vencido</b>
            </p>
          )}
        </div>
        {none && d?.coverage && (
          <>
            <span className="ag-norule">
              <CircleSlash aria-hidden="true" />
              Sin regla para este foro
            </span>
            <p className="ag-explain">
              El despacho no tiene reglas de plazos para la{" "}
              {d.coverage.authority}. No se calcula ninguna fecha ni se aplican
              las reglas de otro foro.
            </p>
            <div className="ag-coverage">
              <FieldRows
                rows={[
                  [
                    "Disparador",
                    `${d.coverage.trigger.label} · ${fullDay(d.coverage.trigger.day)}`,
                  ],
                  ["Fuente", d.coverage.source ?? "—"],
                  ["Reglas de plazos", "Sin cobertura"],
                  [
                    "Calendario",
                    d.coverage.calendarVerifiedAt
                      ? "Cubierto · verificado el " +
                        fullDay(d.coverage.calendarVerifiedAt)
                      : "Sin cobertura",
                  ],
                ]}
              />
            </div>
            <div className="ag-preview">
              <h3>Con fecha manual, así se verá en la lista</h3>
              <div>
                <span>lun 25 ene</span>
                <span>
                  <b>{task.name}</b>
                  <small>
                    <PencilLine aria-hidden="true" />
                    Manual · fijada por quien la escribe, no se recalcula
                  </small>
                </span>
              </div>
            </div>
          </>
        )}
        {d?.trace && <Trace task={task} />}
        {d && !none && <History task={task} zone={zone} />}
        {d && !none && (
          <section className="ag-section">
            <h3>Recordatorios</h3>
            <div className="ag-reminders">
              {reminders.map((n) => (
                <span key={n}>
                  <Bell aria-hidden="true" />
                  {n === 1 ? "1 día antes" : n + " días antes"}
                  {allowed && (
                    <button
                      type="button"
                      aria-label={`Quitar recordatorio de ${n === 1 ? "1 día" : n + " días"}`}
                      onClick={() =>
                        patch(
                          {
                            deadline: facts({
                              reminders: reminders.filter((x) => x !== n),
                            }),
                          },
                          "Recordatorio quitado",
                        )
                      }
                    >
                      <X aria-hidden="true" />
                    </button>
                  )}
                </span>
              ))}
              {allowed && (
                <Menu
                  label="Añadir recordatorio"
                  trigger={(props) => (
                    <Button
                      variant="link"
                      size="compact"
                      icon={Plus}
                      {...props}
                    >
                      Añadir
                    </Button>
                  )}
                >
                  {[1, 2, 3, 5, 7, 10, 30]
                    .filter((n) => !reminders.includes(n))
                    .map((n) => (
                      <MenuItem
                        key={n}
                        onClick={() =>
                          patch(
                            {
                              deadline: facts({
                                reminders: [...reminders, n].sort(
                                  (a, b) => b - a,
                                ),
                              }),
                            },
                            "Recordatorio añadido",
                          )
                        }
                      >
                        {n === 1 ? "1 día antes" : n + " días antes"}
                      </MenuItem>
                    ))}
                </Menu>
              )}
            </div>
            {task.confirmed === false && (
              <p className="ag-hint">
                Sin confirmar no se envían recordatorios.
              </p>
            )}
          </section>
        )}
        {linked.length > 0 && (
          <section className="ag-section ag-docs">
            <h3>Documentos vinculados</h3>
            <ul>
              {linked.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => inspect("doc", x.id)}>
                    <span>{extension(x.name)}</span>
                    {x.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {task.owner && (
          <p className="ag-owner">
            <span>Responsable</span>
            <Avatar name={task.owner} decorative />
            {task.owner}
          </p>
        )}
      </div>
      {allowed && (
        <div className="ag-panel-foot">
          {editing ? (
            <ManualDate
              today={today}
              save={setDay}
              cancel={() => edit(false)}
            />
          ) : none ? (
            <>
              <div>
                <Button variant="primary" onClick={() => edit(true)}>
                  Fijar fecha manual
                </Button>
                <Button
                  onClick={() =>
                    void requestVendor(
                      "coverage",
                      `Pedir a Galeeuz reglas de plazos para la ${d!.coverage!.authority}`,
                      `Reglas de plazos · ${d!.coverage!.authority}`,
                      () =>
                        patch(
                          {
                            deadline: facts({
                              coverage: {
                                ...d!.coverage!,
                                requestedAt: Date.now(),
                              },
                            }),
                          },
                          "Cobertura solicitada",
                        ),
                    )
                  }
                >
                  Pedir cobertura
                </Button>
              </div>
              <p className="ag-hint">
                Pedir cobertura avisa a quien administra Jurisdicciones y
                materias en Despacho.
              </p>
            </>
          ) : (
            <>
              <div>
                {task.confirmed === false ? (
                  <Button
                    variant="primary"
                    icon={Check}
                    onClick={() =>
                      write(
                        ctx,
                        [confirm(task, me, Date.now())],
                        "Plazo confirmado",
                      )
                    }
                  >
                    Confirmar
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    icon={Check}
                    disabled={task.status === "Hecha"}
                    onClick={() =>
                      patch({ status: "Hecha" }, "Marcado cumplido")
                    }
                  >
                    Marcar cumplido
                  </Button>
                )}
                <Menu
                  label="Reasignar"
                  trigger={(props) => <Button {...props}>Reasignar</Button>}
                >
                  {members.map((name) => (
                    <MenuItem
                      key={name}
                      selection="radio"
                      checked={name === task.owner}
                      onClick={() => patch({ owner: name }, "Reasignado")}
                    >
                      {name}
                    </MenuItem>
                  ))}
                </Menu>
              </div>
              <button
                type="button"
                className="ag-edit"
                onClick={() => edit(true)}
              >
                <PencilLine aria-hidden="true" />
                Editar fecha manualmente…
              </button>
              {d?.source === "calculated" && (
                <p className="ag-warn">
                  <TriangleAlert aria-hidden="true" />
                  Si editas la fecha, el plazo pasa a Manual y deja de
                  recalcularse cuando cambie el disparador.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </aside>
  );
}

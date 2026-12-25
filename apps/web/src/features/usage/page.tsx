/** `Despacho › Ajustes › Plan y uso`. */
import { Download } from "lucide-react";
import { useState } from "react";
import { Avatar, Button, SegmentedControl } from "@/shared/ui";
import { csv } from "../firm/csv";
import { requestVendor } from "../firm/request-vendor";

import { download, go, useApp } from "../overview/store";
import { pricing } from "./config";
import {
  atLong,
  clock,
  dayAt,
  dayMonth,
  dayText,
  kinds,
  money,
  planOf,
  shortDay,
  type Breakdown,
  type UsageData,
  type Week,
} from "./model";
import { Bar } from "./notices";
import { openUsage } from "./open";
import { clockNow, useUsage, type Usage } from "./use-usage";

const free =
  "Nunca consumen uso: subir y guardar archivos, leer, buscar, editar a mano, la agenda, verificar y el portal del cliente.";

function Head({ view, admin }: { view: string; admin: boolean }) {
  return (
    <header className="fm-head">
      <h2>Plan y uso</h2>
      {admin && (
        <SegmentedControl
          label="Vista de plan y uso"
          value={view}
          onChange={(v) =>
            go("/firm/settings/plan" + (v === "usage" ? "" : "?view=" + v))
          }
          options={[
            ["usage", "Uso"],
            ["plans", "Plan"],
            ["billing", "Facturación"],
          ]}
        />
      )}
    </header>
  );
}

function Total({
  title,
  value,
  right,
  sub,
  percent,
  note,
}: {
  title: string;
  value: string;
  right: string;
  sub: string;
  percent: number;
  note: string;
}) {
  return (
    <section className="us-total" aria-label={title}>
      <div>
        <p>
          <span>{title}</span>
          <strong>{value}</strong>
        </p>
        <p>
          <b>{right}</b>
          <span>{sub}</span>
        </p>
      </div>
      <Bar value={percent} warn={percent >= pricing.warning} />
      <small>{note}</small>
    </section>
  );
}

const Shares = ({
  title,
  rows,
}: {
  title: string;
  rows: [string, number][];
}) => (
  <section>
    <h3>{title}</h3>
    <ul className="us-shares" aria-label={title}>
      {rows.map(([name, percent]) => (
        <li key={name}>
          <span>{name}</span>
          <Bar value={percent} />
          <span>{percent} %</span>
        </li>
      ))}
    </ul>
  </section>
);

const byKind = (b: Breakdown) =>
  kinds.map(([k, label]): [string, number] => [label, b.byKind[k]]);

function Weeks({
  weeks,
  current,
  last,
}: {
  weeks: Week[];
  current: number;
  last: string;
}) {
  const all: [string, number][] = [
    ...weeks
      .slice(-6)
      .map((w): [string, number] => [dayMonth(w.startedAt), w.used]),
    [last, current],
  ];
  return (
    <ol className="us-weeks">
      {all.map(([label, used], i) => (
        <li key={i} data-current={i === all.length - 1 || undefined}>
          <span>{used} %</span>
          <i style={{ blockSize: used * 0.9 + "px" }} aria-hidden="true" />
          <small>{label}</small>
        </li>
      ))}
    </ol>
  );
}

function AdminUsage({ usage, data }: { usage: Usage; data: UsageData }) {
  const { firm } = usage;
  const plan = planOf(data.planId)!;
  const cut = data.workspace.weeks.at(-1)?.cut
    ? data.workspace.weeks.at(-1)
    : undefined;
  // Plan and resets of the period, pro rata, with no markup.
  const period = data.allocation.period;
  const total =
    plan.monthly +
    data.receipts
      .filter((r) => r.concept === "reset" && r.day.startsWith(period))
      .reduce((n, r) => n + r.total, 0);
  const rows = data.allocation.rows.map((r) => ({
    ...r,
    amount: money((total * r.percent) / 100, true),
  }));
  const when = new Intl.DateTimeFormat("es-MX", {
    month: "long",
    year: "numeric",
  })
    .format(dayAt(period + "-15"))
    .replace(" de ", " ");
  return (
    <>
      <Total
        title="Límite semanal del despacho"
        value={data.used + " % usado"}
        right={`Queda ${Math.max(0, 100 - data.used)} %`}
        sub={"Se restablece " + atLong(data.week.resetsAt)}
        percent={data.used}
        note={`Plan ${plan.name} · ${money(plan.monthly)} al mes · miembros ilimitados`}
      />
      <section>
        <h3>Uso por persona</h3>
        <p className="us-fine">
          El tope es la parte máxima del límite semanal que puede usar una
          persona. No es una parte reservada. Por omisión,{" "}
          {pricing.defaultCeiling} %.
        </p>
        <table className="fm-table us-people" aria-label="Uso por persona">
          <thead>
            <tr>
              <th scope="col">Persona</th>
              <th scope="col">Usado esta semana</th>
              <th scope="col">Tope de uso</th>
            </tr>
          </thead>
          <tbody>
            {firm.data.members.map((m) => (
              <tr key={m.id}>
                <td>
                  <span className="fm-person">
                    <Avatar name={m.name || m.email} decorative />
                    <span>
                      <b>{m.name || m.email}</b>
                      <small>{m.title}</small>
                    </span>
                  </span>
                </td>
                <td>
                  <span className="us-used">
                    <Bar value={data.members[m.id] ?? 0} />
                    {data.members[m.id] ?? 0} %
                  </span>
                </td>
                <td>
                  <select
                    aria-label={"Tope de " + m.name}
                    value={m.ceiling}
                    onChange={(e) =>
                      firm.act({
                        type: "ceiling",
                        id: m.id,
                        ceiling: Number(e.target.value),
                      })
                    }
                  >
                    {[
                      ...new Set([
                        ...[10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
                        m.ceiling,
                      ]),
                    ]
                      .sort((a, b) => a - b)
                      .map((n) => (
                        <option key={n} value={n}>
                          {n} %
                        </option>
                      ))}
                  </select>
                  <span>del límite semanal</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="us-two">
        <Shares title="Por tipo de trabajo" rows={byKind(data.workspace)} />
        <section>
          <h3>Semanas anteriores</h3>
          <Weeks
            weeks={data.workspace.weeks}
            current={data.used}
            last={
              cut ? "Desde " + dayMonth(data.week.startedAt) : "Esta semana"
            }
          />
          {cut && (
            <p className="us-fine">
              La semana del {dayMonth(cut.startedAt)} se restableció el{" "}
              {shortDay(data.week.startedAt)} a las {clock(data.week.startedAt)}
              ; desde entonces cuenta una semana nueva.
            </p>
          )}
        </section>
      </div>
      <p className="us-free">{free}</p>
      <section>
        <header className="us-line">
          <div>
            <h3>Uso por expediente · {when}</h3>
            <p className="us-fine">
              El importe es una asignación: plan y restablecimientos del periodo
              ({money(total)}) a prorrata, sin recargo.
            </p>
          </div>
          <Button
            icon={Download}
            onClick={() =>
              download(
                "asignacion-por-expediente.csv",
                csv([
                  ["Expediente", "Cliente", "Parte del uso", "Asignación"],
                  ...rows.map((r) => [
                    r.matter,
                    r.client,
                    r.percent + " %",
                    r.amount,
                  ]),
                  [
                    "Asignación a prorrata, sin recargo",
                    "",
                    "",
                    money(total, true),
                  ],
                ]),
              )
            }
          >
            Exportar asignación por expediente
          </Button>
        </header>
        <table className="fm-table us-money" aria-label="Uso por expediente">
          <thead>
            <tr>
              {["Expediente", "Cliente", "Parte del uso", "Asignación"].map(
                (h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.matter}>
                <td>{r.matter}</td>
                <td>{r.client}</td>
                <td>{r.percent} %</td>
                <td>{r.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

/** A member reads their own usage and the firm's share; no person, no price. */
function MemberUsage({ usage, data }: { usage: Usage; data: UsageData }) {
  const { firm } = usage;
  const me = firm.me!;
  const own = data.members[me.id] ?? 0;
  const mine = data.request?.by === me.id ? data.request : undefined;
  const people = firm.data.members.length;
  return (
    <>
      <Total
        title="Tu uso esta semana"
        value={`${own} % de un tope de ${me.ceiling} %`}
        right={`Puedes usar ${Math.max(0, me.ceiling - own)} % más`}
        sub={"Se restablece " + atLong(data.week.resetsAt)}
        percent={(own / me.ceiling) * 100}
        note="Se cuenta sobre el límite semanal del despacho. Tu tope es un máximo, no una parte reservada."
      />
      <Total
        title="Uso del despacho"
        value={data.used + " % usado"}
        right={`Queda ${Math.max(0, 100 - data.used)} %`}
        sub={
          people > 1
            ? `Lo comparten las ${people} personas del despacho`
            : "Todo es tuyo"
        }
        percent={data.used}
        note="Si llega al 100 %, el trabajo nuevo del agente se detiene para todos. Leer, editar y exportar siguen igual."
      />
      <div className="us-two">
        <Shares title="Por tipo de trabajo" rows={byKind(data.own)} />
        <Shares
          title="Por expediente"
          rows={data.own.byMatter.map((m) => [m.name, m.percent])}
        />
      </div>
      <section>
        <h3>Semanas anteriores</h3>
        <Weeks weeks={data.own.weeks} current={own} last="Esta semana" />
      </section>
      <p className="us-free">{free}</p>
      <section className="us-short">
        <h3>Si te falta uso</h3>
        <p>
          Esperar no tiene costo. Si el despacho alcanzó su límite, puedes pedir
          un restablecimiento; lo decide el propietario o un administrador de
          facturación. Si llegaste a tu tope, puedes pedir que lo suban.
        </p>
        {mine ? (
          <p>
            Pedido enviado.{" "}
            <Button
              variant="link"
              onClick={() => void usage.command({ type: "withdraw" })}
            >
              Retirar
            </Button>
          </p>
        ) : (
          <div>
            <Button
              onClick={() =>
                void usage.command({ type: "request", request: "reset" })
              }
            >
              Pedir restablecimiento
            </Button>
            <Button
              onClick={() =>
                void usage.command({
                  type: "request",
                  request: "raise_ceiling",
                })
              }
            >
              Pedir más a un administrador
            </Button>
          </div>
        )}
      </section>
    </>
  );
}

function Plans({ data }: { data: UsageData }) {
  const [cadence, set] = useState("monthly");
  const yearly = cadence === "annual";
  const readOnly = useApp().p.role === "Lector";
  const current = planOf(data.planId)!;
  const [first] = pricing.plans;
  return (
    <>
      <div className="us-line">
        <div>
          <h3 className="us-title">Planes</h3>
          <p className="us-lead">
            El plan es del despacho. Miembros ilimitados, almacenamiento sin
            límite fijo (uso razonable) y todas las funciones. Solo cambia el
            límite semanal.
          </p>
        </div>
        <SegmentedControl
          label="Periodo de cobro"
          value={cadence}
          onChange={set}
          options={[
            ["monthly", "Mensual"],
            ["annual", `Anual · ${pricing.annualFreeMonths} meses sin costo`],
          ]}
        />
      </div>
      <ul className="us-plans">
        {pricing.plans.map((p) => (
          <li key={p.id} data-current={p === current || undefined}>
            <header>
              <h4>{p.name}</h4>
              {p === current && <span>Plan actual</span>}
            </header>
            <strong>{money(yearly ? p.annual : p.monthly)}</strong>
            <span>al {yearly ? "año" : "mes"}, el despacho</span>
            <small>
              {yearly
                ? `${pricing.annualFreeMonths} meses sin costo`
                : `o ${money(p.annual)} al año`}
            </small>
            <hr />
            <b>{p.multiplier}×&nbsp; límite semanal</b>
            <p>{p.guidance}</p>
            <small>Restablecimiento: {money(p.reset)}</small>
            <Button
              disabled={p === current}
              onClick={() => openUsage({ kind: "plan", planId: p.id })}
            >
              {p === current ? "Plan actual" : "Cambiar a " + p.name}
            </Button>
          </li>
        ))}
        <li>
          <header>
            <h4>A medida</h4>
          </header>
          <strong>Cotizado</strong>
          <span>según el despacho</span>
          <small>facturación por factura</small>
          <hr />
          <b>Límite mayor</b>
          <p>
            Inicio de sesión único (SSO), región de datos y límites más altos.
          </p>
          <small>Restablecimiento: según contrato</small>
          <Button
            disabled={readOnly}
            onClick={() =>
              void requestVendor(
                "sales",
                "Pedir que ventas te contacte",
                "Plan A medida",
              )
            }
          >
            Hablar con ventas
          </Button>
        </li>
      </ul>
      <p className="us-fine">
        Ejemplos ilustrativos: una «revisión grande» es de 12 documentos por 8
        columnas. El consumo real depende del tamaño de los documentos.
      </p>
      <section className="us-all">
        <h3>Todos los planes incluyen todo</h3>
        <p>
          Agente, revisión en tabla, verificación de citas, playbooks, agenda,
          comparar documentos y portal del cliente.
        </p>
      </section>
      <section className="us-compare">
        <h3>Restablecer uso o cambiar de plan</h3>
        <p>
          Si el límite se alcanza una vez al mes, restablecer el uso cuesta
          menos que subir de plan. Un restablecimiento vuelve el uso a 0 % y no
          sube el límite.
        </p>
        {pricing.plans.slice(1).map((next, i) => {
          const from = pricing.plans[i]!;
          const more = yearly
            ? next.annual - from.annual
            : next.monthly - from.monthly;
          const limit =
            next.multiplier +
            "× límite" +
            (from === first ? "" : ` en lugar de ${from.multiplier}×`);
          return (
            <p key={next.id} className="us-fine">
              Desde {from.name}:{" "}
              {yearly
                ? `${next.name} cuesta ${money(more)} más al año (${money(Math.round((more / 12) * 100) / 100)} al mes)`
                : `2 restablecimientos son ${money(2 * from.reset)}; ${next.name} cuesta ${money(more)} más al mes`}{" "}
              y da {limit}.
            </p>
          );
        })}
        <p className="us-fine">
          Se ofrece desde el {pricing.resetFrom} % usado, máximo{" "}
          {pricing.maxResetsPerMonth} al mes, no se acumula y no se vende
          durante la prueba. No hay compra automática.
        </p>
      </section>
      <p className="us-legal">
        Miembros ilimitados para las personas de tu organización. Cada cuenta es
        personal. No se permite compartir un espacio entre despachos ni revender
        el acceso.
        <br />
        Almacenamiento sin límite fijo para los documentos de trabajo de tu
        organización. No es un servicio de respaldo ni de archivo masivo; ante
        un volumen atípico te contactaremos antes de tomar medidas.
        <br />
        Pagos procesados por Stripe.
      </p>
    </>
  );
}

const Fields = ({ rows }: { rows: [string, string][] }) => (
  <dl className="us-rows">
    {rows.map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

const fullDay = (day: string) => dayText(day) + " " + day.slice(0, 4);

function Billing({ usage, data }: { usage: Usage; data: UsageData }) {
  const { firm } = usage;
  const plan = planOf(data.planId)!;
  const yearly = data.cadence === "annual";
  const b = data.billing;
  const next =
    "nextCharge" in b ? fullDay(b.nextCharge) : "Sin cobro programado";
  return (
    <>
      <section className="us-panel">
        <header>
          <h3>Próximo cobro</h3>
          {!yearly && (
            <Button onClick={() => openUsage({ kind: "annual" })}>
              Cambiar a anual
            </Button>
          )}
        </header>
        <Fields
          rows={[
            [
              next,
              `${money(yearly ? plan.annual : plan.monthly, true)} · Plan ${plan.name}, facturación ${yearly ? "anual" : "mensual"}`,
            ],
            ["Restablecimientos", "Se cobran al comprarlos; no se suman aquí"],
            [
              "Pago anual",
              `${pricing.annualFreeMonths} meses sin costo: ${money(plan.annual)} al año en lugar de ${money(plan.monthly * 12)}`,
            ],
            ...(data.change
              ? ([
                  [
                    "Cambio programado",
                    `${planOf(data.change.planId)!.name} desde el ${fullDay(data.change.from)}`,
                  ],
                ] as [string, string][])
              : []),
          ]}
        />
        {data.change && (
          <Button
            variant="link"
            onClick={() => void usage.command({ type: "cancel-change" })}
          >
            Deshacer el cambio
          </Button>
        )}
      </section>
      <section className="us-panel">
        <header>
          <h3>Método de pago</h3>
          <Button onClick={() => openUsage({ kind: "card" })}>
            Gestionar pago
          </Button>
        </header>
        <Fields
          rows={[
            [
              "Tarjeta",
              data.card
                ? `${data.card.brand} •••• ${data.card.last4} · vence ${data.card.expires}`
                : "Sin tarjeta",
            ],
            ["Titular", firm.data.name],
          ]}
        />
      </section>
      <section className="us-panel">
        <header>
          <h3>Datos de facturación</h3>
          <Button onClick={() => go("/firm/settings/firm")}>Editar</Button>
        </header>
        <Fields
          rows={[
            ["Razón social", firm.data.name],
            ["Identificación fiscal (RFC)", firm.data.taxId],
            ["Domicilio fiscal", firm.data.address],
            ["Correo para recibos", data.receiptsEmail],
          ]}
        />
      </section>
      <section>
        <h3>Facturas y recibos</h3>
        <table className="fm-table us-receipts" aria-label="Facturas y recibos">
          <thead>
            <tr>
              {["Fecha", "Concepto", "Importe", "Descarga"].map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.receipts.map((r) => (
              <tr key={r.id}>
                <td>{fullDay(r.day)}</td>
                <td>
                  {r.label}
                  <small>{r.detail}</small>
                </td>
                <td>{money(r.total, true)}</td>
                <td>
                  <Button
                    variant="ghost"
                    size="compact"
                    icon={Download}
                    aria-label={`Descargar recibo del ${fullDay(r.day)} (CSV)`}
                    onClick={() =>
                      download(
                        `recibo-${r.day}.csv`,
                        csv([
                          ["Fecha", "Concepto", "Importe"],
                          [r.day, r.label, money(r.total, true)],
                        ]),
                      )
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {b.state !== "cancelling" ? (
        <section className="us-line us-cancel">
          <div>
            <b>Cancelar al final del periodo</b>
            <p className="us-fine">
              Sigue activo hasta que termine. Tus documentos se pueden exportar
              siempre. Pagos procesados por Stripe.
            </p>
          </div>
          <Button variant="ghost" onClick={() => openUsage({ kind: "cancel" })}>
            Cancelar plan
          </Button>
        </section>
      ) : (
        <p className="us-fine">El plan se cancela el {fullDay(b.ends)}.</p>
      )}
    </>
  );
}

function TrialEnded({ usage, data }: { usage: Usage; data: UsageData }) {
  const b = data.billing as { chargedOn: string; nextCharge: string };
  const plan = planOf(data.planId)!;
  return (
    <div className="us us-ended">
      <h2>Tu prueba terminó: el plan {plan.name} está activo</h2>
      <p>
        Cobramos {money(plan.monthly, true)} el {dayText(b.chargedOn)} a{" "}
        {data.card?.brand} •••• {data.card?.last4}. El siguiente cobro es el{" "}
        {dayText(b.nextCharge)}.
      </p>
      <Fields
        rows={[
          ["Plan", `${plan.name} · ${money(plan.monthly, true)} al mes`],
          [
            "Límite semanal",
            `El mismo de la prueba (${plan.multiplier}×); se puede restablecer desde ahora`,
          ],
          ["Miembros", `${usage.firm.data.members.length} · ilimitados`],
          ["Almacenamiento", "Sin límite fijo (uso razonable)"],
        ]}
      />
      <div>
        <Button variant="primary" onClick={() => go("/assistant")}>
          Ir al Agente
        </Button>
        <Button onClick={() => go("/firm/settings/plan?view=billing")}>
          Ver facturación
        </Button>
      </div>
      <p className="us-fine">
        Puedes cancelar al final del periodo. Tus documentos se pueden exportar
        siempre. Pagos procesados por Stripe.
      </p>
    </div>
  );
}

export function PlanPage() {
  const usage = useUsage();
  const { query } = useApp();
  const { data, firm } = usage;
  if (!data || !firm.me)
    return <p className="fm-note">No se pudo leer el uso del despacho.</p>;
  const view = (firm.admin && query.get("view")) || "usage";
  // Said the day the trial charges; afterwards this is the usual page.
  if (
    firm.admin &&
    view === "usage" &&
    data.billing.state === "trial_ended" &&
    data.billing.chargedOn === new Date(clockNow()).toISOString().slice(0, 10)
  )
    return <TrialEnded usage={usage} data={data} />;
  return (
    <div className="us" data-view={view}>
      <Head view={view} admin={firm.admin} />
      {!firm.admin ? (
        <MemberUsage usage={usage} data={data} />
      ) : view === "plans" ? (
        <Plans data={data} />
      ) : view === "billing" ? (
        <Billing usage={usage} data={data} />
      ) : (
        <AdminUsage usage={usage} data={data} />
      )}
    </div>
  );
}

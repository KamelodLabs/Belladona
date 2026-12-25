/**
 * Every dialog that moves money. Each names the amount and what happens to the
 * week, and none can be confirmed twice.
 */
import { useRef, useState, type ReactNode } from "react";
import { Button, Modal, Toast } from "@/shared/ui";
import { RepositoryError } from "../../contracts";
import { CardFields } from "../access/plan";
import { go } from "../overview/store";
import { pricing } from "./config";
import {
  atLong,
  atShort,
  clock,
  dayAt,
  dayMonth,
  dayText,
  longDay,
  money,
  month,
  planOf,
  previewPlan,
  shortDay,
} from "./model";
import { openUsage, useAsked, type Ask } from "./open";
import { clockNow, useUsage, type Usage } from "./use-usage";

const close = () => openUsage();

function Frame({
  title,
  children,
  cancel = "Cancelar",
  action,
}: {
  title: string;
  children: ReactNode;
  cancel?: string | null;
  action: ReactNode;
}) {
  return (
    <Modal title={title} exit={close}>
      <div className="us-dialog">{children}</div>
      <div className="ui-dialog-foot">
        {cancel && (
          <Button variant="ghost" onClick={close}>
            {cancel}
          </Button>
        )}
        {action}
      </div>
    </Modal>
  );
}

const Rows = ({
  rows,
  box,
}: {
  rows: [string, ReactNode][];
  box?: boolean;
}) => (
  <dl className={box ? "us-rows us-box" : "us-rows"}>
    {rows.map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

/**
 * `Stripe` handles the card: its own fields, its own frame. A card number never
 * reaches this application.
 */
function Card() {
  return (
    <Frame
      title="Método de pago"
      cancel={null}
      action={
        <Button variant="primary" onClick={close}>
          Entendido
        </Button>
      }
    >
      <CardFields />
      <p className="us-fine">Pagos procesados por Stripe.</p>
    </Frame>
  );
}

const once = () => crypto.randomUUID();

function Reset({
  usage,
  runId,
  done,
}: {
  usage: Usage;
  runId?: string;
  done: (paid: number) => void;
}) {
  const [key, setKey] = useState(once);
  const [now] = useState(clockNow);
  const [refused, refuse] = useState<RepositoryError>();
  // Held until the answer: a double click sends one purchase.
  const pending = useRef(false);
  const [busy, hold] = useState(false);
  const data = usage.data!;
  const offer = usage.offer()!;
  const plan = planOf(data.planId)!;
  const next = pricing.plans[pricing.plans.indexOf(plan) + 1];
  const name = month(now);
  const card = data.card && `${data.card.brand} •••• ${data.card.last4}`;
  const day = weekdayName(data.week.resetsAt);
  const notice = (title: string, body: ReactNode) => (
    <Frame
      title={title}
      cancel={null}
      action={
        <Button variant="primary" onClick={close}>
          Entendido
        </Button>
      }
    >
      {body}
    </Frame>
  );
  if (offer.state === "too_early")
    return notice(
      "Todavía no hace falta restablecer",
      <>
        <b>El despacho lleva {data.used} % del límite semanal.</b>
        <p>
          Restablecer uso se ofrece desde el {pricing.resetFrom} % usado, para
          que no pagues por uso que todavía tienes.
        </p>
        <p className="us-fine">
          Se restablece {atLong(data.week.resetsAt)}, sin costo.
        </p>
      </>,
    );
  if (offer.state === "monthly_maximum")
    return (
      <Frame
        title={`Ya compraron ${offer.bought} restablecimientos en ${name}`}
        cancel="Esperar"
        action={
          <Button
            variant="primary"
            onClick={() => {
              close();
              go("/firm/settings/plan?view=plans");
            }}
          >
            Cambiar de plan
          </Button>
        }
      >
        <p>
          Es el máximo por mes. Podrán comprar otro desde el{" "}
          {dayText(offer.nextPurchase)}.
        </p>
        {next && (
          <p className="us-fine">
            {offer.bought} × {money(plan.reset)} ={" "}
            {money(offer.bought * plan.reset)}. {next.name} cuesta{" "}
            {money(next.monthly - plan.monthly)} más al mes y da{" "}
            {next.multiplier}× el límite; hoy pagarían solo la parte
            proporcional.
          </p>
        )}
        <p className="us-fine">
          Esperar no tiene costo: se restablece {atLong(data.week.resetsAt)}.
        </p>
      </Frame>
    );
  if (offer.state !== "available")
    return notice(
      "No se puede restablecer",
      <p>
        {offer.state === "unavailable_in_trial"
          ? "Durante la prueba no se restablece el uso."
          : offer.state === "not_allowed"
            ? "Lo compran el propietario o un administrador de facturación."
            : "Revisa el plan y el método de pago del despacho."}{" "}
        Se restablece {atLong(data.week.resetsAt)}, sin costo.
      </p>,
    );
  const price = money(offer.price);
  const resumes = runId && (
    <p>
      Este trabajo continúa en cuanto pagues. Los demás trabajos en pausa
      esperan «Reanudar».
    </p>
  );
  return (
    <Frame
      title="Restablecer uso"
      action={
        <Button
          variant="primary"
          disabled={busy}
          onClick={async () => {
            if (pending.current) return;
            pending.current = true;
            hold(true);
            const result = await usage.send({
              type: "buy-reset",
              key,
              runId,
            });
            if (!(result instanceof RepositoryError)) {
              close();
              return done(result.receipts[0]!.total);
            }
            pending.current = false;
            hold(false);
            // No answer may mean it was charged: the same key buys once.
            if (result.code !== "unavailable") setKey(once());
            refuse(result);
          }}
        >
          {refused ? "Reintentar" : "Restablecer uso"} · {price}
        </Button>
      }
    >
      {offer.ordinal > 1 ? (
        <>
          <p>
            Sería el restablecimiento número {offer.ordinal} de {name}. El
            anterior fue el {shortDay(offer.previous!)}.
          </p>
          {next && (
            <div className="us-box">
              <b>Compara antes de pagar</b>
              <p>
                {offer.ordinal} × {price} = {money(offer.ordinal * offer.price)}{" "}
                este mes. {next.name} cuesta{" "}
                {money(next.monthly - plan.monthly)} más al mes y da{" "}
                {next.multiplier}× el límite, todas las semanas.
              </p>
              <Button
                onClick={() => openUsage({ kind: "plan", planId: next.id })}
              >
                Cambiar a {next.name}
              </Button>
            </div>
          )}
          <Rows
            rows={[
              [
                "Antes",
                `${longDay(data.week.resetsAt)}, ${clock(data.week.resetsAt)}`,
              ],
              [
                "Después",
                <b key="after">
                  {longDay(offer.nextResetsAt)}, {clock(offer.nextResetsAt)}
                </b>,
              ],
            ]}
          />
          {resumes}
          <p className="us-fine">
            {money(offer.price, true)} a {card}. El uso vuelve a 0 % ahora.
            Pagos procesados por Stripe.
          </p>
        </>
      ) : (
        <>
          <b>El uso del despacho vuelve a 0 % ahora.</b>
          <Rows
            rows={[
              [
                "Semana nueva",
                `Empieza en este momento: ${shortDay(now)}, ${clock(now)}. El límite semanal no sube.`,
              ],
              ["Antes", `Se restablecía ${atLong(data.week.resetsAt)}`],
              [
                "Después",
                <b key="after">
                  Se restablece {atLong(offer.nextResetsAt)}, y luego cada
                  semana
                </b>,
              ],
              [
                "Precio",
                `${money(offer.price, true)}, cobro inmediato (${plan.name})`,
              ],
              ["Tarjeta", card],
            ]}
          />
          {resumes}
          <p className="us-fine">
            Sería el 1.º de máximo {pricing.maxResetsPerMonth} en {name}.
            Esperar al {day} no tiene costo. Pagos procesados por Stripe.
          </p>
        </>
      )}
      {refused && (
        <div className="us-refused" role="alert">
          <b>{refused.message}</b>
          {refused.code !== "unavailable" && (
            <p>
              No se hizo ningún cobro y el uso no cambió. Puedes reintentar,
              usar otra tarjeta o esperar al {day} sin costo.
            </p>
          )}
          <Button onClick={() => openUsage({ kind: "card" })}>
            Cambiar de tarjeta
          </Button>
        </div>
      )}
    </Frame>
  );
}

const weekdayName = (at: number) =>
  new Intl.DateTimeFormat("es-MX", { weekday: "long" }).format(at);

function Change({ usage, planId }: { usage: Usage; planId: string }) {
  const [now] = useState(clockNow);
  const pending = useRef(false);
  const [refused, refuse] = useState<string>();
  const [busy, hold] = useState(false);
  const data = usage.data!;
  const from = planOf(data.planId)!;
  const to = planOf(planId);
  const preview = previewPlan(data, planId, now);
  if (!to || !preview) return null;
  const day = dayText(preview.day);
  const lastDay = dayMonth(dayAt(preview.day) - 86_400_000);
  return (
    <Frame
      title={"Cambiar a " + to.name}
      action={
        <Button
          variant="primary"
          disabled={busy}
          onClick={async () => {
            if (pending.current) return;
            pending.current = true;
            hold(true);
            const result = await usage.send({ type: "plan", planId });
            if (!(result instanceof RepositoryError)) return close();
            pending.current = false;
            hold(false);
            refuse(result.message);
          }}
        >
          {preview.applies === "now"
            ? `Cambiar y cobrar ${money(preview.charge, true)}`
            : "Programar cambio"}
        </Button>
      }
    >
      {preview.applies === "now" ? (
        <>
          <b>
            Límite semanal {to.multiplier}× para todo el despacho. Se aplica al
            confirmar.
          </b>
          <Rows
            box
            rows={[
              ...preview.lines.map(([label, n]): [string, string] => [
                label,
                (n < 0 ? "− " : "") + money(Math.abs(n), true),
              ]),
              [
                "Se cobra hoy",
                `${money(preview.charge, true)} · ${data.card?.brand} •••• ${data.card?.last4}`,
              ],
            ]}
          />
          <p>
            Lo ya usado se conserva: el {data.used} % de {from.name} equivale a
            cerca del {preview.usedAfter} % de {to.name}. Se restablece{" "}
            {atShort(data.week.resetsAt)}, sin cambios.
          </p>
          <p className="us-fine">
            Desde el {dayText(preview.nextCharge)}: {money(to.monthly, true)} al
            mes. Pagos procesados por Stripe.
          </p>
        </>
      ) : (
        <>
          <b>El cambio se aplica al final del periodo, el {lastDay}.</b>
          <Rows
            box
            rows={[
              ["Hoy", <b key="now">No se cobra nada</b>],
              [
                "Hasta el " + lastDay,
                `${from.name}, límite ${from.multiplier}×`,
              ],
              [
                "Desde el " + day,
                `${to.name}, límite ${to.multiplier}× · ${money(to.monthly, true)} al mes`,
              ],
            ]}
          />
          {(data.used * from.multiplier) / to.multiplier > pricing.limit && (
            <p>
              Con un uso como el de esta semana ({data.used} % de {from.name}),{" "}
              {to.name} no alcanzaría
              {from.multiplier === 3 * to.multiplier &&
                ": su límite es la tercera parte"}
              .
            </p>
          )}
          <p className="us-fine">
            Puedes deshacer el cambio antes del {day}. Pagos procesados por
            Stripe.
          </p>
        </>
      )}
      {refused && (
        <p className="us-refused" role="alert">
          {refused}
        </p>
      )}
    </Frame>
  );
}

/** The three changes of the subscription that need one confirmation. */
function Subscription({
  usage,
  kind,
}: {
  usage: Usage;
  kind: "annual" | "cancel" | "activate";
}) {
  const data = usage.data!;
  const plan = planOf(data.planId)!;
  const b = data.billing;
  const [refused, refuse] = useState<string>();
  const [busy, hold] = useState(false);
  const next = "nextCharge" in b ? b.nextCharge : undefined;
  const pending = useRef(false);
  const [title, body, verb] = {
    annual: [
      "Cambiar a anual",
      `${money(plan.annual, true)} al año, ${pricing.annualFreeMonths} meses sin costo. Se cobra ${next ? "el " + dayText(next) : "en el próximo cobro"}. Hoy no se cobra nada.`,
      "Cambiar a anual",
    ],
    cancel: [
      "Cancelar plan",
      "El plan sigue activo hasta el final del periodo y no se vuelve a cobrar. Tus documentos se pueden exportar siempre.",
      "Cancelar al final del periodo",
    ],
    activate: [
      "Activar plan ahora",
      `Se cobran ${money(plan.monthly, true)} hoy a ${data.card?.brand} •••• ${data.card?.last4} por el plan ${plan.name}. La prueba termina y el límite semanal no cambia.`,
      `Activar y cobrar ${money(plan.monthly, true)}`,
    ],
  }[kind] as [string, string, string];
  return (
    <Frame
      title={title}
      action={
        <Button
          variant="primary"
          disabled={busy}
          onClick={async () => {
            // Activating charges: once.
            if (pending.current) return;
            pending.current = true;
            hold(true);
            const result = await usage.send({ type: kind });
            if (!(result instanceof RepositoryError)) {
              close();
              if (kind === "activate") go("/firm/settings/plan");
              return;
            }
            pending.current = false;
            hold(false);
            refuse(result.message);
          }}
        >
          {verb}
        </Button>
      }
    >
      <p>{body}</p>
      {refused && (
        <p className="us-refused" role="alert">
          {refused}
        </p>
      )}
    </Frame>
  );
}

/** Mounted once, in the shell. */
export function UsageDialogs() {
  const asked = useAsked();
  const usage = useUsage();
  const [paid, set] = useState<number>();
  const show = (ask: Ask) => {
    if (!usage.data || usage.firm.outsider) return null;
    if (ask.kind === "card") return <Card />;
    if (ask.kind === "reset")
      return <Reset usage={usage} runId={ask.runId} done={set} />;
    if (ask.kind === "plan")
      return <Change usage={usage} planId={ask.planId} />;
    return <Subscription usage={usage} kind={ask.kind} />;
  };
  return (
    <>
      {asked && show(asked)}
      <Toast
        text={paid ? `Uso restablecido · ${money(paid)}` : ""}
        tone="success"
        action={{
          label: "Ver recibo",
          run: () => {
            set(undefined);
            go("/firm/settings/plan?view=billing");
          },
        }}
        onClose={() => set(undefined)}
      />
    </>
  );
}

/** The small places usage shows up outside `Plan y uso`. */
import {
  CirclePause,
  CreditCard,
  Info,
  Lock,
  Send,
  TriangleAlert,
  Calendar,
  Download,
  FileText,
} from "lucide-react";
import { Banner, Button } from "@/shared/ui";
import { go } from "../overview/store";
import { pricing } from "./config";
import {
  atLong,
  atShort,
  clock,
  dayText,
  level,
  money,
  planOf,
  type PauseReason,
} from "./model";
import { openUsage } from "./open";
import { clockNow, useUsage } from "./use-usage";

export const Bar = ({ value, warn }: { value: number; warn?: boolean }) => (
  <span className="us-bar" data-warn={warn || undefined} aria-hidden="true">
    <i style={{ inlineSize: Math.min(100, value) + "%" }} />
  </span>
);

/** The indicator of the account menu. */
export function UsageMeter() {
  const { data, firm, paused } = useUsage();
  if (!data || firm.outsider || !firm.me) return null;
  const at = level(data.used);
  const warn = data.used >= pricing.warning;
  const left = 100 - data.used;
  const own = data.members[firm.me.id] ?? 0;
  const [Icon, note] =
    at === "reached"
      ? [
          CirclePause,
          "Alcanzaron el límite semanal. Leer, editar y exportar siguen funcionando.",
        ]
      : paused === "own_ceiling"
        ? [TriangleAlert, "Llegaste a tu límite dentro del despacho."]
        : at === "normal"
          ? [undefined, ""]
          : [
              at === "warning" ? TriangleAlert : Info,
              `Queda el ${left} % del límite semanal.`,
            ];
  return (
    <div className="us-meter" role="presentation">
      <p>
        <span>Uso del despacho</span>
        <b data-warn={warn || undefined}>{data.used} %</b>
      </p>
      <Bar value={data.used} warn={warn} />
      {firm.data.members.length > 1 && (
        <small data-warn={paused === "own_ceiling" || undefined}>
          Tu uso: {own} % de un tope de {firm.me.ceiling} %
        </small>
      )}
      <small>Se restablece {atShort(data.week.resetsAt)}</small>
      {Icon && (
        <small
          className="us-note"
          data-warn={warn || paused === "own_ceiling" || undefined}
        >
          <Icon aria-hidden="true" />
          {note}
        </small>
      )}
    </div>
  );
}

/** Under the composer, from 90 %. */
export function UsageWarning() {
  const { data, firm } = useUsage();
  if (!data || firm.outsider || level(data.used) !== "warning") return null;
  return (
    <p className="us-warning" role="status">
      <TriangleAlert aria-hidden="true" />
      Queda el {100 - data.used} % del límite semanal del despacho. Se
      restablece {atShort(data.week.resetsAt)}.
      <Button variant="link" onClick={() => go("/firm/settings/plan")}>
        Ver uso
      </Button>
    </p>
  );
}

/** Above the composer while a charge is failing. */
export function GraceCard() {
  const { data, firm } = useUsage();
  if (!data || firm.outsider || data.billing.state !== "payment_failed")
    return null;
  return (
    <section className="us-grace">
      <b>
        Si no se actualiza el pago antes del {dayText(data.billing.graceEnds)}
      </b>
      <p>
        El agente queda en solo lectura: no hay ejecuciones nuevas ni tareas
        programadas. Documentos, expedientes y agenda siguen disponibles y
        puedes exportarlos siempre.
      </p>
    </section>
  );
}

/** What an unpaid workspace can still do. */
export function ReadOnlyActions() {
  const { data } = useUsage();
  if (data?.billing.state !== "read_only") return null;
  return (
    <div className="us-available">
      <span>Disponible ahora:</span>
      <Button icon={FileText} onClick={() => go("/library")}>
        Abrir documentos
      </Button>
      <Button icon={Download} onClick={() => go("/firm/settings/security")}>
        Exportar todo
      </Button>
      <Button icon={Calendar} onClick={() => go("/calendar")}>
        Ver agenda
      </Button>
    </div>
  );
}

/** The billing state over the agent. */
export function BillingBanner() {
  const { data, firm } = useUsage();
  if (!data || firm.outsider) return null;
  const b = data.billing;
  const plan = planOf(data.planId)!;
  const card = data.card && `${data.card.brand} •••• ${data.card.last4}`;
  const price = money(plan.monthly, true);
  const activate = firm.buyer && {
    label: "Activar plan ahora",
    run: () => openUsage({ kind: "activate" }),
  };
  const pay = firm.buyer && {
    label: "Actualizar pago",
    run: () => openUsage({ kind: "card" }),
  };
  if (b.state === "trial") {
    const soon = b.days - b.day <= 3;
    return (
      <div className="us-banner">
        <Banner icon={Calendar} action={activate || undefined}>
          {soon
            ? `Tu prueba termina en ${b.days - b.day} días: el ${dayText(b.chargeOn)} se cobran ${price} a ${card} y sigue el plan ${plan.name}.`
            : `Prueba, día ${b.day} de ${b.days}. El ${dayText(b.chargeOn)} se cobran ${price} (${plan.name}). Durante la prueba no se restablece el uso.`}
        </Banner>
      </div>
    );
  }
  if (b.state === "payment_failed")
    return (
      <div className="us-banner">
        <Banner tone="warning" icon={CreditCard} action={pay || undefined}>
          No pudimos cobrar {price} el {dayText(b.failedOn)} a {card}. Todo
          sigue funcionando hasta el {dayText(b.graceEnds)}.
        </Banner>
      </div>
    );
  if (b.state === "read_only")
    return (
      <div className="us-banner">
        <Banner icon={Lock} action={pay || undefined}>
          Agente en solo lectura desde el {dayText(b.since)}: pago pendiente.
          Tus documentos siguen disponibles y puedes exportarlos.
        </Banner>
      </div>
    );
  return null;
}

/**
 * The foot of a run a limit stopped. Once usage is available again the card
 * shows its own `Reanudar`.
 */
export function PausedActions({
  reason,
  runId,
}: {
  reason: PauseReason;
  runId?: string;
}) {
  const usage = useUsage();
  const { data, firm } = usage;
  if (!data) return null;
  const keeps =
    "Nada se pierde. Con uso disponible lo reanudas donde se quedó; no se reanuda solo. Leer, buscar, editar y exportar siguen funcionando.";
  const reset = atShort(data.week.resetsAt);
  const mine = data.request?.by === firm.me?.id ? data.request : undefined;
  const buyers = firm.data.members.filter(
    (m) =>
      !m.external &&
      (m.id === firm.data.ownerId || (m.role === "admin" && m.billing)),
  );
  const either = (wide: string, narrow: string) => (
    <>
      <span className="us-wide">{wide}</span>
      <span className="us-narrow">{narrow}</span>
    </>
  );
  const asked = (text: string) => (
    <p className="us-asked">
      <Send aria-hidden="true" />
      {text}
      <Button
        variant="ghost"
        size="compact"
        onClick={() => void usage.command({ type: "withdraw" })}
      >
        Retirar
      </Button>
    </p>
  );
  if (reason === "agent_read_only")
    return <p>{keeps} El pago de la suscripción está pendiente.</p>;
  if (reason === "own_ceiling")
    return (
      <>
        <p>{keeps}</p>
        {mine ? (
          asked("Pediste más uso a un administrador. Te aviso cuando responda.")
        ) : (
          <footer>
            <Button
              variant="primary"
              onClick={() =>
                void usage.command({
                  type: "request",
                  request: "raise_ceiling",
                  runId,
                })
              }
            >
              Pedir más a un administrador
            </Button>
          </footer>
        )}
        <small>
          Usaste tu tope de {firm.me?.ceiling} % del límite semanal. El despacho
          lleva {data.used} %, así que las demás personas pueden seguir. Se
          restablece {reset}.
        </small>
      </>
    );
  if (firm.buyer) {
    const price = planOf(data.planId)!.reset;
    return (
      <>
        <p>
          {either(
            "Nada se pierde. No se reanuda solo. Si restableces el uso desde aquí, este trabajo continúa de inmediato; los demás en pausa esperan «Reanudar». Leer, buscar, editar y exportar siguen funcionando.",
            "Nada se pierde. Si restableces el uso aquí, este trabajo continúa de inmediato; los demás esperan «Reanudar».",
          )}
        </p>
        <footer>
          <Button
            variant="primary"
            onClick={() => openUsage({ kind: "reset", runId })}
          >
            Restablecer uso · {money(price)}
          </Button>
          <Button onClick={() => go("/firm/settings/plan?view=plans")}>
            Cambiar de plan
          </Button>
        </footer>
        <small>
          {either(
            "Restablecer vuelve el uso a 0 % ahora; no sube el límite. Esperar no tiene costo.",
            "El uso vuelve a 0 % ahora; no sube el límite.",
          )}
        </small>
      </>
    );
  }
  const owner = firm.who(firm.data.ownerId);
  const today =
    mine &&
    new Date(mine.at).toDateString() === new Date(clockNow()).toDateString();
  return (
    <>
      <p>{either(keeps, "Nada se pierde: lo reanudas tú cuando haya uso.")}</p>
      {mine ? (
        <>
          {asked(
            `Restablecimiento pedido a ${owner} ${today ? "hoy" : atLong(mine.at)} a las ${clock(mine.at)}. Te aviso cuando responda.`,
          )}
          <small>
            Si no responde, el uso se restablece sin costo{" "}
            {atLong(data.week.resetsAt)} y te aviso para que lo reanudes.
          </small>
        </>
      ) : (
        <>
          <footer>
            <Button
              variant="primary"
              onClick={() =>
                void usage.command({
                  type: "request",
                  request: "reset",
                  runId,
                })
              }
            >
              Pedir restablecimiento
            </Button>
          </footer>
          <small>
            {either(
              `Lo compran el propietario o un administrador de facturación: ${buyers.map((m) => m.name).join(" o ")}. Esperar no tiene costo.`,
              `Lo compran ${owner}, propietario${buyers
                .filter((m) => m.id !== firm.data.ownerId)
                .map((m) => ", o " + m.name)
                .join("")}.`,
            )}
          </small>
        </>
      )}
    </>
  );
}

/** Over `Programado`: scheduled work is skipped out loud. */
export function SkippedNotice() {
  const { data, firm } = useUsage();
  if (!data?.skipped || data.used < pricing.limit) return null;
  const price = money(planOf(data.planId)!.reset);
  return (
    <section className="us-skipped" role="status">
      <CirclePause aria-hidden="true" />
      <div>
        <b>
          «{data.skipped.job}» no se ejecutó {atLong(data.skipped.at)}:
          alcanzaron el límite semanal.
        </b>
        <p>
          Las ejecuciones con el límite alcanzado se omiten. La próxima con uso
          es {atLong(data.skipped.next)}
          {firm.buyer && `; también puedes restablecer el uso ahora (${price})`}
          .
        </p>
      </div>
      {firm.buyer && (
        <Button variant="ghost" onClick={() => openUsage({ kind: "reset" })}>
          Restablecer uso · {price}
        </Button>
      )}
    </section>
  );
}

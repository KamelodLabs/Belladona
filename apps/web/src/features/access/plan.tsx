import {
  CardCvcElement,
  CardExpiryElement,
  CardNumberElement,
  Elements,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { Stripe, StripeElementStyle } from "@stripe/stripe-js";
// `pure` adds no script tag until a card field is actually shown.
import { loadStripe } from "@stripe/stripe-js/pure";
import { useState, type ReactNode } from "react";
import { Button, SelectField } from "@/shared/ui";
import { go } from "../overview/store";
import { Heading, Page, Redirect, submit } from "./layout";
import { cardOutcome, payment, signupGate, type CardOutcome } from "./model";
import { flow } from "./session";

/*
 * Fixture of what the server returns for this step. It owns the prices, the
 * trial and its dates, creates the SetupIntent and, once the card is saved, the
 * subscription. Local mode has no server, so there is no client secret.
 */
const offer: { plans: [string, string][]; secret?: string } = {
  plans: [
    ["essential", "Esencial · USD 100 al mes"],
    ["professional", "Profesional · USD 250 al mes"],
    ["intensive", "Intensivo · USD 600 al mes"],
  ],
};

const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
let stripe: Promise<Stripe | null> | undefined;

export function PlanStep() {
  const away = signupGate("plan", flow.draft);
  if (away) return <Redirect to={away} />;
  if (payment(key, offer.secret) === "unconfigured") return <PlanView />;
  stripe ??= loadStripe(key!);
  return (
    <Elements stripe={stripe}>
      <CardPlan />
    </Elements>
  );
}

/**
 * The card boxes alone, for Plan y uso. Saving a card from there needs the
 * server; here the number only ever lives in Stripe's own frames.
 */
export function CardFields() {
  if (payment(key, undefined) === "unconfigured") return <CardBoxes />;
  stripe ??= loadStripe(key!);
  return (
    <Elements stripe={stripe}>
      <MountedCardBoxes />
    </Elements>
  );
}

function MountedCardBoxes() {
  const [style] = useState(cardStyle);
  return <CardBoxes fields={cardElements(style)} />;
}

function cardElements(style: StripeElementStyle): Record<Card, ReactNode> {
  const options = { style };
  return {
    number: <CardNumberElement options={options} />,
    expiry: <CardExpiryElement options={options} />,
    cvc: <CardCvcElement options={options} />,
  };
}

/** Stripe's hosted fields. Without them the boxes are inert. */
function CardBoxes({ fields }: { fields?: Record<Card, ReactNode> }) {
  const box = (card: Card, label: string) =>
    fields ? (
      // Stripe asks for the label to wrap its element.
      <label className="ac-card">
        <span>{label}</span>
        <div>{fields[card]}</div>
      </label>
    ) : (
      <div className="ac-card" data-inert="">
        <span>{label}</span>
        <div />
      </div>
    );
  return (
    <>
      {box("number", "Número de tarjeta")}
      <div className="ac-two">
        {box("expiry", "Vencimiento")}
        {box("cvc", "CVC")}
      </div>
    </>
  );
}

/** Stripe's frames cannot read the page's tokens, so their values are copied. */
function cardStyle(): StripeElementStyle {
  const token = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return {
    base: {
      color: token("--c-ink"),
      fontSize: "13px",
      "::placeholder": { color: token("--c-ink-3") },
    },
    invalid: { color: token("--c-issue") },
  };
}

function CardPlan() {
  const stripe = useStripe();
  const elements = useElements();
  const [style] = useState(cardStyle);
  const [outcome, setOutcome] = useState<CardOutcome>();
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    const card = elements?.getElement(CardNumberElement);
    if (!stripe || !card || !offer.secret || busy) return;
    setBusy(true);
    const result = cardOutcome(
      await stripe.confirmCardSetup(offer.secret, {
        payment_method: { card },
      }),
    );
    setBusy(false);
    setOutcome(result);
    if (result === "ok") go("/signup/team");
  };
  const change = () => {
    setOutcome(undefined);
    elements?.getElement(CardExpiryElement)?.clear();
    elements?.getElement(CardCvcElement)?.clear();
    const number = elements?.getElement(CardNumberElement);
    number?.clear();
    number?.focus();
  };
  return (
    <PlanView
      busy={busy}
      outcome={outcome}
      onStart={payment(key, offer.secret) === "ready" ? confirm : undefined}
      onChangeCard={change}
      fields={cardElements(style)}
    />
  );
}

type Card = "number" | "expiry" | "cvc";

export function PlanView({
  fields,
  outcome,
  busy,
  onStart,
  onChangeCard,
}: {
  /** Stripe's hosted fields. Without them the boxes are inert. */
  fields?: Record<Card, ReactNode>;
  outcome?: CardOutcome;
  busy?: boolean;
  /** Missing while payment is not configured: no trial starts without a card. */
  onStart?: () => void;
  onChangeCard?: () => void;
}) {
  const [plan, setPlan] = useState("essential");
  return (
    <Page>
      <Heading title="Agrega tu tarjeta">
        Paso 2 de 3 · Prueba de 14 días con el límite de Esencial. No se cobra
        hasta el día 15.
      </Heading>
      <form className="ac-form" onSubmit={submit(() => onStart?.())}>
        <SelectField
          label="Plan"
          name="plan"
          options={offer.plans}
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
        />
        <CardBoxes fields={fields} />
        {!onStart && (
          <p className="ac-help" role="status">
            El pago todavía no está configurado: aquí no se pueden capturar
            tarjetas y la prueba no empieza.
          </p>
        )}
        {outcome === "declined" && (
          <div className="ac-refused" role="alert">
            <b>Tu banco rechazó la tarjeta</b>
            <p>
              No se hizo ningún cobro y la prueba no empezó. Revisa los datos,
              reintenta o usa otra tarjeta.
            </p>
            <Button size="compact" onClick={onChangeCard}>
              Cambiar de tarjeta
            </Button>
          </div>
        )}
        {outcome === "failed" && (
          <p className="ac-alert" role="alert">
            No pudimos confirmar la tarjeta. La prueba no empezó; reintenta.
          </p>
        )}
        <Button
          type="submit"
          variant="primary"
          size="large"
          loading={busy}
          disabled={!onStart}
        >
          {outcome && outcome !== "ok" ? "Reintentar" : "Empezar la prueba"}
        </Button>
      </form>
      <p className="ac-note">
        Pagos procesados por Stripe. Una prueba por dominio verificado. Puedes
        cancelar antes del día 15 sin costo y activar el plan cuando quieras.
      </p>
    </Page>
  );
}

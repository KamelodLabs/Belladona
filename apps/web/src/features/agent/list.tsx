import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  BriefcaseBusiness,
  CalendarClock,
  Check,
  ChevronDown,
  CircleAlert,
  CircleDashed,
  CircleX,
  FileText,
  Gavel,
  Info,
  LoaderCircle,
  Shield,
} from "lucide-react";
import { EmptyState, SearchField, Tag } from "../../shared/ui";
import { matches, type ChatState, type Row } from "./model";

export const examples = [
  {
    text: "Calcula la liquidación por el despido de Ortega Ruiz",
    where: "Laboral · Colombia",
    icon: BriefcaseBusiness,
  },
  {
    text: "Analiza el límite de responsabilidad en el arbitraje Nordhaven",
    where: "Ley inglesa",
    icon: Gavel,
  },
  {
    text: "Resume la oposición presentada contra la marca LUMBRE",
    where: "EUIPO",
    icon: Shield,
  },
  {
    text: "Revisa la terminación anticipada del arrendamiento",
    where: "México · CDMX",
    icon: FileText,
  },
];

function State({ state }: { state: ChatState }) {
  const Icon =
    state.label === "Sin cobertura"
      ? Info
      : {
          review: CircleAlert,
          unverified: CircleDashed,
          done: Check,
          accent: LoaderCircle,
          issue: CircleX,
        }[state.tone];
  return (
    <span className="agState" data-tone={state.tone}>
      <Icon aria-hidden="true" />
      {state.label}
    </span>
  );
}

export function Home({
  composer,
  recent,
  background,
  onExample,
}: {
  composer: ReactNode;
  recent: Row[];
  background?: { name: string; next: string };
  /** An example fills the composer; it does not send. */
  onExample?: (text: string) => void;
}) {
  return (
    <div className="agHome">
      {composer}
      <section aria-label="Prueba con">
        <h2>Prueba con</h2>
        <ul className="agExamples">
          {examples.map(({ text, where, icon: Icon }) => (
            <li key={text}>
              <button type="button" onClick={() => onExample?.(text)}>
                <Icon aria-hidden="true" />
                <span>{text}</span>
                <small>{where}</small>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {recent.length > 0 && (
        <section aria-label="Continuar">
          <header>
            <h2>Continuar</h2>
            <Link href="/assistant/all">Ver todas</Link>
          </header>
          <ul className="agRecent">
            {recent.slice(0, 5).map((r) => (
              <li key={r.id}>
                <a href={"/assistant/" + r.id}>
                  <span>
                    <b>{r.title}</b>
                    <small>{r.matter}</small>
                  </span>
                  <State state={r.state} />
                  <time>{r.when}</time>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {background && (
        <Link className="agBackground" href="/firm/scheduled">
          <CalendarClock aria-hidden="true" />
          <b>En segundo plano</b>
          <span>{background.name}</span>
          <small>Próxima: {background.next}</small>
        </Link>
      )}
    </div>
  );
}

export function Conversations({
  rows,
  matters,
}: {
  rows: Row[];
  matters: { id: string; name: string }[];
}) {
  const [query, search] = useState("");
  const [matter, filter] = useState("");
  const shown = rows.filter(
    (r) => (!matter || r.chat.matter === matter) && matches(r.chat, query),
  );
  return (
    <div className="agAll">
      <div className="agFilters">
        <SearchField
          label="Buscar en títulos y mensajes"
          value={query}
          set={search}
        />
        <span className="ui-select">
          <select
            className="ui-field-box"
            aria-label="Expediente"
            value={matter}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">Todos los expedientes</option>
            {matters.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" />
        </span>
      </div>
      {["Hoy", "Esta semana", "Anteriores"].map((title) => {
        const list = shown.filter((r) => r.group === title);
        return (
          list.length > 0 && (
            <section key={title} aria-label={title}>
              <h2>{title}</h2>
              <ul className="agRecent">
                {list.map((r) => (
                  <li key={r.id}>
                    <a href={"/assistant/" + r.id}>
                      <span>
                        <b>{r.title}</b>
                        <small>
                          <Tag>{r.matter || "Sin expediente"}</Tag>
                          {r.place}
                        </small>
                      </span>
                      <State state={r.state} />
                      <time>{r.when}</time>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
      {!shown.length && (
        <EmptyState
          variant="no-results"
          title={
            query
              ? "No hay conversaciones que coincidan con «" + query + "»"
              : matter
                ? "No hay conversaciones de este expediente"
                : "Todavía no hay conversaciones"
          }
        />
      )}
    </div>
  );
}

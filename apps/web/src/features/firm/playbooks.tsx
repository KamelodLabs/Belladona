import {
  BookOpen,
  Check,
  CircleAlert,
  CircleCheck,
  CircleX,
  Info,
  Lock,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { useState } from "react";
import type { Playbook, Position, Rule } from "../../contracts";
import {
  Banner,
  Button,
  EmptyState,
  IconButton,
  Modal,
  SearchField,
  SelectField,
  TextField,
} from "@/shared/ui";
import { fold } from "../overview/model";
import { NotFound } from "../overview/not-found";
import { go } from "../overview/store";
import { Header } from "../overview/ui";
import { authority, changes } from "./model";
import type { Firm } from "./use-firm";
import { Grid, Note, shortDay } from "./ui";

export function PlaybookList({ firm }: { firm: Firm }) {
  const [q, set] = useState("");
  const [naming, name] = useState<string>();
  const all = firm.data.playbooks;
  const shown = all.filter((b) =>
    fold([b.name, b.area, b.party, b.law].join(" ")).includes(fold(q.trim())),
  );
  return (
    <>
      <Header title="Despacho">
        {firm.admin && (
          <Button variant="primary" icon={Plus} onClick={() => name("")}>
            Nuevo playbook
          </Button>
        )}
      </Header>
      {!firm.admin && (
        <Banner icon={Lock}>
          Solo lectura. Un administrador crea y publica los playbooks.
        </Banner>
      )}
      {all.length ? (
        <>
          <div className="fm-lead">
            <Note>
              Posiciones del despacho por área, parte y ley aplicable. Cada
              revisión usa una copia de la versión vigente.
            </Note>
            <SearchField label="Buscar playbooks" value={q} set={set} />
          </div>
          <Grid
            label="Playbooks"
            rows={shown}
            keyOf={(b) => b.id}
            onRow={(b) => go("/firm/playbooks/" + b.id)}
            columns={[
              [
                "Nombre",
                (b) => (
                  <a className="fm-name" href={"/firm/playbooks/" + b.id}>
                    <BookOpen aria-hidden="true" />
                    {b.name}
                  </a>
                ),
              ],
              ["Área", (b) => b.area],
              ["Parte representada", (b) => b.party],
              ["Ley aplicable", (b) => b.law],
              ["Reglas", (b) => b.rules.length],
              ["Actualizado", (b) => shortDay(b.updated)],
              ["Propietario", (b) => firm.who(b.owner)],
            ]}
          />
          {!shown.length && <Note>Ningún playbook coincide.</Note>}
        </>
      ) : (
        <EmptyState
          icon={BookOpen}
          title="Aún no hay playbooks"
          variant="first-run"
          action={
            firm.admin && (
              <Button variant="primary" onClick={() => name("")}>
                Nuevo playbook
              </Button>
            )
          }
        >
          Escribe las posiciones del despacho y cada revisión las comparará con
          el contrato.
        </EmptyState>
      )}
      {naming !== undefined && (
        <Modal title="Nuevo playbook" exit={() => name(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const next = firm.act({ type: "new-playbook", name: naming });
              if (!next) return;
              name(undefined);
              go("/firm/playbooks/" + next.playbooks.at(-1)!.id);
            }}
          >
            <TextField
              label="Nombre"
              value={naming}
              onChange={(e) => name(e.target.value)}
              required
            />
            <div className="fm-foot">
              <Button variant="ghost" onClick={() => name(undefined)}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                Crear
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

const emptyPosition = { text: "", why: "" };

function Stance({
  kind,
  label,
  help,
  value,
  onSave,
}: {
  kind: "standard" | "fallback" | "unacceptable";
  label: string;
  help: string;
  value: Position;
  onSave?: (value: Position) => void;
}) {
  const [draft, set] = useState<Position>();
  const Icon = {
    standard: CircleCheck,
    fallback: CircleAlert,
    unacceptable: CircleX,
  }[kind];
  return (
    <section className="fm-stance">
      <header>
        <span className="fm-chip" data-kind={kind}>
          <Icon aria-hidden="true" />
          {label}
        </span>
        <span>{help}</span>
        {onSave && !draft && (
          <IconButton
            label={"Editar " + label}
            icon={Pencil}
            size="compact"
            onClick={() => set(value)}
          />
        )}
      </header>
      {draft ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            onSave!(draft);
            set(undefined);
          }}
        >
          <TextField
            area
            rows={3}
            label="Redacción"
            value={draft.text}
            onChange={(e) => set({ ...draft, text: e.target.value })}
          />
          <TextField
            label="Por qué"
            value={draft.why}
            onChange={(e) => set({ ...draft, why: e.target.value })}
          />
          <div className="fm-foot">
            <Button variant="ghost" onClick={() => set(undefined)}>
              Cancelar
            </Button>
            <Button type="submit">Guardar en el borrador</Button>
          </div>
        </form>
      ) : (
        <>
          <p className="fm-quote">{value.text}</p>
          <p className="fm-why">
            <b>Por qué</b>
            {value.why}
          </p>
        </>
      )}
    </section>
  );
}

function Facts({ firm, book }: { firm: Firm; book: Playbook }) {
  // Controls only: `run` refuses the same, and the server repeats it.
  const may =
    !!firm.me && authority(firm.data, firm.me, "playbook") === "confirm";
  const all = firm.data.playbooks;
  return (
    <div className="fm-facts">
      {(
        [
          ["area", "Área", firm.data.areas],
          [
            "party",
            "Parte representada",
            [
              "Arrendatario",
              "Arrendador",
              "Cualquiera",
              ...all.map((b) => b.party),
            ],
          ],
          ["law", "Ley aplicable", all.map((b) => b.law)],
        ] as const
      ).map(([key, label, options]) => (
        <SelectField
          key={key}
          label={label}
          value={book[key]}
          disabled={!may}
          onChange={(e) =>
            firm.act({
              type: "facts",
              id: book.id,
              area: book.area,
              party: book.party,
              law: book.law,
              [key]: e.target.value,
            })
          }
          options={[...new Set([book[key], ...options])].map(
            (o): [string, string] => [
              o,
              o === "México · CDMX" ? "México · Ciudad de México" : o,
            ],
          )}
        />
      ))}
    </div>
  );
}

function RuleView({
  firm,
  book,
  rule,
  edit,
}: {
  firm: Firm;
  book: Playbook;
  rule: Rule;
  edit?: (rule: Rule) => void;
}) {
  const put = (values: Partial<Rule>) => edit!({ ...rule, ...values });
  return (
    <>
      <Facts firm={firm} book={book} />
      {book.nonNegotiable && (
        <div className="fm-never">
          <b>
            <Lock aria-hidden="true" />
            Innegociable de este playbook
          </b>
          <p>{book.nonNegotiable}</p>
        </div>
      )}
      <h2>{rule.topic}</h2>
      <Note>{rule.about}</Note>
      <p className="fm-info">
        <Info aria-hidden="true" />
        Cada revisión guarda una copia de la versión con la que se ejecutó.
        Editar aquí no cambia revisiones anteriores.
      </p>
      <Stance
        kind="standard"
        label="Estándar"
        help="Nuestra redacción preferida"
        value={rule.standard}
        onSave={edit && ((standard) => put({ standard }))}
      />
      {rule.fallbacks.map((f, i) => (
        <Stance
          key={i}
          kind="fallback"
          label={"Alternativa " + (i + 1)}
          help="Se puede conceder sin consultar"
          value={f}
          onSave={
            edit &&
            ((value) =>
              put({
                fallbacks: rule.fallbacks.map((x, j) => (j === i ? value : x)),
              }))
          }
        />
      ))}
      {edit && (
        <Button
          variant="link"
          icon={Plus}
          onClick={() => put({ fallbacks: [...rule.fallbacks, emptyPosition] })}
        >
          Agregar alternativa
        </Button>
      )}
      <Stance
        kind="unacceptable"
        label="Inaceptable"
        help="No firmar sin autorización"
        value={rule.unacceptable}
        onSave={edit && ((unacceptable) => put({ unacceptable }))}
      />
      <SelectField
        label="Quién aprueba una desviación"
        value={rule.approver}
        disabled={!edit}
        onChange={(e) => put({ approver: e.target.value })}
        options={[
          ...new Set([
            rule.approver,
            "Socia responsable del expediente",
            "Propietario del despacho",
            "Administrador",
          ]),
        ]}
        help="Aplica a todo lo que no sea el estándar o una alternativa listada."
      />
    </>
  );
}

function Deviations({ firm, book }: { firm: Firm; book: Playbook }) {
  const pending = book.proposals.find((p) => p.state === "pending");
  const topic = (id: string) =>
    book.rules.find((r) => r.id === id)?.topic ?? "";
  const main = pending
    ? book.deviations.filter((d) => d.rule === pending.rule)
    : [];
  const rest = book.deviations.filter((d) => !main.includes(d));
  const table = (rows: typeof rest, label: string, head: string) => (
    <>
      <h3>
        {label} · {rows.length}
      </h3>
      <Grid
        label={label}
        rows={rows}
        keyOf={(d) => d.id}
        columns={[
          ["Fecha", (d) => shortDay(d.date)],
          ["Expediente", (d) => <b>{d.matter}</b>],
          [head, (d) => d.accepted],
          ["Aprobó", (d) => firm.who(d.by)],
        ]}
      />
    </>
  );
  return (
    <>
      <h2>Desviaciones</h2>
      <Note>
        Lo que se aceptó fuera del estándar y de las alternativas, por
        expediente. A partir de 3 iguales en 12 meses el agente propone
        actualizar la regla.
      </Note>
      {pending && (
        <div className="fm-warn">
          <CircleAlert aria-hidden="true" />
          <p>
            <b>
              {topic(pending.rule)}: {pending.count} aceptadas en 12 meses
            </b>
            <span>Propuesta pendiente de aprobación.</span>
          </p>
          <Button
            variant="primary"
            onClick={() => go(`/firm/playbooks/${book.id}/proposal`)}
          >
            Ver propuesta
          </Button>
        </div>
      )}
      {main.length > 0 &&
        table(main, topic(pending!.rule), "Desviación aceptada")}
      {rest.length > 0 && table(rest, "Otras reglas", "Desviación aceptada")}
      {!book.deviations.length && <Note>Sin desviaciones aceptadas.</Note>}
    </>
  );
}

function ProposalView({ firm, book }: { firm: Firm; book: Playbook }) {
  const p = book.proposals.find((p) => p.state === "pending");
  if (!p) return <Note>No hay propuestas pendientes.</Note>;
  const may =
    !!firm.me && authority(firm.data, firm.me, "playbook") === "confirm";
  const decide = (approve: boolean) => {
    if (firm.act({ type: "proposal", id: book.id, proposal: p.id, approve }))
      go("/firm/playbooks/" + book.id);
  };
  const from = book.deviations.filter((d) => d.rule === p.rule);
  const rule = book.rules.find((r) => r.id === p.rule);
  return (
    <>
      <h2>{rule?.topic}</h2>
      <Note>
        {p.count} desviaciones aceptadas en 12 meses
        {p.summary ? ": " + p.summary : ""}. Nada cambia hasta que lo apruebes.
      </Note>
      <section className="fm-proposal">
        <header>
          <h3>
            Agregar alternativa {(rule?.fallbacks.length ?? 0) + 1}: {p.label}
          </h3>
          <span className="fm-chip" data-kind="fallback">
            <CircleAlert aria-hidden="true" />
            Por revisar
          </span>
        </header>
        <div>
          <small>Antes</small>
          <p>{p.before}</p>
        </div>
        <div data-now="">
          <small>Ahora</small>
          <p>{p.after}</p>
        </div>
        <Note>{p.why}</Note>
        {p.source && (
          <p className="fm-source">
            <span>1</span>
            {p.source}
          </p>
        )}
        <footer>
          <Button disabled={!may} onClick={() => decide(false)}>
            Rechazar
          </Button>
          <Button
            variant="primary"
            disabled={!may}
            onClick={() => decide(true)}
          >
            Aprobar cambio
          </Button>
        </footer>
      </section>
      <h4>Desviaciones que originan la propuesta</h4>
      <Grid
        label="Desviaciones que originan la propuesta"
        rows={from}
        keyOf={(d) => d.id}
        columns={[
          ["Fecha", (d) => shortDay(d.date)],
          ["Expediente", (d) => <b>{d.matter}</b>],
          ["Desviación aceptada", (d) => d.accepted],
          ["Aprobó", (d) => firm.who(d.by)],
        ]}
      />
      <h4>Si apruebas</h4>
      <ul className="fm-effects">
        <li>
          <Check aria-hidden="true" />
          Se publica la versión {book.version + 1} del playbook con tu nombre y
          la fecha.
        </li>
        <li>
          <Check aria-hidden="true" />
          Las próximas revisiones usan la versión {book.version + 1}; las{" "}
          {book.tested} anteriores conservan la {book.version}.
        </li>
        <li>
          <X aria-hidden="true" />
          No se modifica ningún contrato ni documento del expediente.
        </li>
      </ul>
    </>
  );
}

export function PlaybookPage({
  firm,
  id,
  sub,
}: {
  firm: Firm;
  id: string;
  sub?: string;
}) {
  const book = firm.data.playbooks.find((b) => b.id === id);
  const [picked, pick] = useState<string>();
  // The draft seen when the dialog opened: publishing refers to that one.
  const [publishing, publish] = useState<number>();
  const [past, history] = useState(false);
  if (!book) return <NotFound />;
  const rules = book.draft?.rules ?? book.rules;
  const rule =
    rules.find((r) => r.id === picked) ??
    rules.find((r) => r.id === book.proposals[0]?.rule) ??
    rules[0];
  const save = (next: Rule[]) =>
    firm.act({ type: "draft", id: book.id, rules: next });
  const edit = firm.drafter
    ? (next: Rule) => save(rules.map((r) => (r.id === next.id ? next : r)))
    : undefined;
  const may =
    !!firm.me && authority(firm.data, firm.me, "playbook") === "confirm";
  const view = sub === "deviations" || sub === "proposal" ? sub : "rules";
  const next = book.version + 1;
  return (
    <>
      <Header
        title={book.name}
        crumbs={[["Playbooks", "/firm/playbooks"], [book.name]]}
      >
        {view === "rules" && firm.drafter && (
          <>
            <Button onClick={() => go("/reviews/new?playbook=" + book.id)}>
              Probar con un contrato
            </Button>
            <Button
              variant="primary"
              disabled={!may || !book.draft}
              onClick={() => publish(book.draft!.at)}
            >
              Publicar cambios
            </Button>
          </>
        )}
      </Header>
      <div className="fm-book">
        <aside>
          <nav className="fm-switch" aria-label="Vista del playbook">
            <a
              href={"/firm/playbooks/" + book.id}
              aria-current={view !== "deviations" ? "page" : undefined}
            >
              Reglas
            </a>
            <a
              href={`/firm/playbooks/${book.id}/deviations`}
              aria-current={view === "deviations" ? "page" : undefined}
            >
              Desviaciones · {book.deviations.length}
            </a>
          </nav>
          <div className="fm-rules-head">
            <h3>Reglas · {rules.length}</h3>
            {firm.drafter && (
              <IconButton
                label="Agregar regla"
                icon={Plus}
                size="compact"
                onClick={() => {
                  const id = crypto.randomUUID();
                  save([
                    ...rules,
                    {
                      id,
                      topic: "Regla " + (rules.length + 1),
                      about: "",
                      standard: emptyPosition,
                      fallbacks: [],
                      unacceptable: emptyPosition,
                      approver: "Socia responsable del expediente",
                    },
                  ]);
                  pick(id);
                }}
              />
            )}
          </div>
          <ul>
            {rules.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  aria-current={r.id === rule?.id ? "true" : undefined}
                  onClick={() => {
                    pick(r.id);
                    if (view !== "rules") go("/firm/playbooks/" + book.id);
                  }}
                >
                  {r.topic}
                  {book.proposals.some(
                    (p) => p.rule === r.id && p.state === "pending",
                  ) && <span className="fm-tag-proposal">Propuesta</span>}
                </button>
              </li>
            ))}
          </ul>
          <footer>
            <b>
              {book.version
                ? `Versión ${book.version} · publicada`
                : "Sin publicar"}
            </b>
            {book.version > 0 && (
              <>
                <span>
                  {shortDay(book.updated)} · {firm.who(book.publishedBy)}
                </span>
                <span>Probado contra {book.tested} contratos</span>
                <Button variant="link" onClick={() => history(true)}>
                  Ver historial de versiones
                </Button>
              </>
            )}
          </footer>
        </aside>
        <article>
          {view === "deviations" ? (
            <Deviations firm={firm} book={book} />
          ) : view === "proposal" ? (
            <ProposalView firm={firm} book={book} />
          ) : rule ? (
            <RuleView
              key={rule.id}
              firm={firm}
              book={book}
              rule={rule}
              edit={edit}
            />
          ) : (
            <Note>Agrega la primera regla.</Note>
          )}
        </article>
      </div>
      {past && (
        <Modal title="Historial de versiones" exit={() => history(false)}>
          {/* Read from the audit log: nothing else is kept of old versions. */}
          <ul className="fm-history">
            {firm.data.audit
              .filter(
                (e) =>
                  e.object === book.name &&
                  e.verb.startsWith("publicó la versión"),
              )
              .toReversed()
              .map((e) => (
                <li key={e.id}>
                  {e.who} {e.verb} {e.object} · {shortDay(e.at)}
                </li>
              ))}
          </ul>
          <Note>
            Versión {book.version} · {shortDay(book.updated)} ·{" "}
            {firm.who(book.publishedBy)}
          </Note>
        </Modal>
      )}
      {publishing !== undefined && (
        <Modal
          title={"Publicar versión " + next}
          exit={() => publish(undefined)}
        >
          <b>
            La versión {next} es un borrador: las revisiones siguen usando la
            versión {book.version} hasta que se publique.
          </b>
          <dl className="fm-changes">
            {changes(book).map(([label, value]) => (
              <div key={label + value}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
            <div>
              <dt>Cambió</dt>
              <dd>
                {firm.who(book.draft?.by ?? "")} · {shortDay(publishing)}
              </dd>
            </div>
            <div>
              <dt>Aprueba</dt>
              <dd>
                {[firm.me?.name, firm.me?.title].filter(Boolean).join(", ")} ·
                puede publicar
              </dd>
            </div>
          </dl>
          <Note>
            Las revisiones ya hechas conservan la versión con la que se
            ejecutaron. Quien no puede publicar envía el borrador a la Bandeja
            de quien aprueba.
          </Note>
          <div className="fm-foot">
            <Button variant="ghost" onClick={() => publish(undefined)}>
              Seguir editando
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                firm.act({ type: "publish", id: book.id, draftAt: publishing });
                publish(undefined);
              }}
            >
              Publicar versión {next}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

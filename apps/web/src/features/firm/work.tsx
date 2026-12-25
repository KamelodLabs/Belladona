/** `Plantillas` and `Programado`. */
import { useApp } from "../overview/store";
import { persist } from "../overview/actions";
import { jobs as readJobs } from "../overview/agent-records";
import { memberOf } from "../overview/member";
import { chatJobRows } from "./data";
import { SkippedNotice } from "../usage";
import {
  Calendar,
  ChevronRight,
  FileSearch,
  FileText,
  Gavel,
  Inbox,
  Pause,
  Play,
  Plus,
} from "lucide-react";
import { useState } from "react";
import type { FirmTemplate, Job } from "../../contracts";
import {
  Button,
  EmptyState,
  IconButton,
  Modal,
  SearchField,
  TextField,
} from "@/shared/ui";
import { fold, row, uid } from "../overview/model";
import { go, save } from "../overview/store";
import { Header } from "../overview/ui";
import type { Firm } from "./use-firm";
import { Grid, Note, shortDay } from "./ui";

/** Stored text is drawn as text; a `{{blank}}` becomes a marked word. */
function Paper({ body }: { body: string }) {
  return (
    <div className="fm-paper">
      {body.split("\n").map((line, i) => (
        <p key={i}>
          {line
            .split(/\{\{([^{}]+)\}\}/g)
            .map((part, j) => (j % 2 ? <mark key={j}>{part}</mark> : part))}
        </p>
      ))}
    </div>
  );
}

function Preview({ firm, t }: { firm: Firm; t: FirmTemplate }) {
  const [all, showAll] = useState(false);
  const asked = all ? t.questions : t.questions.slice(0, 6);
  return (
    <aside className="fm-preview" aria-label="Vista previa">
      <header>
        <div>
          <h2>{t.name}</h2>
          <small>
            {t.type} · {t.questions.length} campos · v{t.version}
          </small>
        </div>
        <Button
          variant="primary"
          disabled={!firm.drafter}
          onClick={async () => {
            if (!(await firm.act({ type: "used-template", id: t.id }))) return;
            const id = uid();
            const doc = row("doc", t.name + ".docx", {
              id,
              text: t.body,
              status: "Borrador",
            });
            if (save(doc, "", true) !== undefined) go("/studio/" + id);
          }}
        >
          Usar plantilla
        </Button>
      </header>
      <Paper body={t.body} />
      {t.questions.length > 0 && (
        <>
          <h3>
            <span>Preguntas para llenarla</span>
            <span>
              {asked.length} de {t.questions.length}
            </span>
          </h3>
          <ul>
            {asked.map((q) => (
              <li key={q.text}>
                {q.text}
                <small>{q.type}</small>
              </li>
            ))}
          </ul>
          {asked.length < t.questions.length && (
            <Button variant="link" onClick={() => showAll(true)}>
              Ver las {t.questions.length} preguntas
            </Button>
          )}
        </>
      )}
    </aside>
  );
}

function Named({
  title,
  body,
  onSave,
  close,
}: {
  title: string;
  /** Label of the second field. */
  body: string;
  onSave: (name: string, body: string) => Promise<unknown>;
  close: () => void;
}) {
  const [name, rename] = useState("");
  const [text, write] = useState("");
  return (
    <Modal title={title} exit={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await onSave(name, text)) close();
        }}
      >
        <TextField
          label="Nombre"
          value={name}
          onChange={(e) => rename(e.target.value)}
          required
        />
        <TextField
          area
          rows={6}
          label={body}
          value={text}
          onChange={(e) => write(e.target.value)}
        />
        <div className="fm-foot">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function Templates({ firm, id }: { firm: Firm; id?: string }) {
  const [q, set] = useState("");
  const [picked, pick] = useState(id);
  const [adding, add] = useState(false);
  const all = firm.data.templates;
  const shown = all.filter((t) =>
    fold([t.name, t.area, t.law].join(" ")).includes(fold(q.trim())),
  );
  const current = all.find((t) => t.id === picked) ?? all[0];
  return (
    <>
      <Header title="Despacho">
        {firm.drafter && (
          <Button
            variant="primary"
            icon={Plus}
            disabled={firm.busy}
            onClick={() => add(true)}
          >
            Nueva plantilla
          </Button>
        )}
      </Header>
      {current ? (
        <>
          <SearchField label="Buscar plantillas" value={q} set={set} />
          <Grid
            label="Plantillas"
            rows={shown}
            keyOf={(t) => t.id}
            selected={current.id}
            onRow={(t) => pick(t.id)}
            columns={[
              [
                "Nombre",
                (t) => (
                  <button type="button" className="fm-name">
                    <FileText aria-hidden="true" />
                    {t.name}
                  </button>
                ),
              ],
              ["Área", (t) => t.area],
              ["Jurisdicción", (t) => t.law],
              ["Idioma", (t) => t.languages],
              ["Último uso", (t) => shortDay(t.lastUsed)],
            ]}
          />
          {!shown.length && <Note>Ninguna plantilla coincide.</Note>}
          <Preview key={current.id} firm={firm} t={current} />
        </>
      ) : (
        <EmptyState
          icon={FileText}
          title="Aún no hay plantillas"
          variant="first-run"
          action={
            firm.drafter && (
              <Button variant="primary" onClick={() => add(true)}>
                Nueva plantilla
              </Button>
            )
          }
        >
          Guarda los escritos que repites y llénalos con preguntas.
        </EmptyState>
      )}
      {adding && (
        <Named
          title="Nueva plantilla"
          body="Texto. Escribe los espacios como {{nombre}}"
          close={() => add(false)}
          onSave={(name, body) =>
            firm.act({ type: "new-template", name, body })
          }
        />
      )}
    </>
  );
}

const starts = [
  [
    Gavel,
    "Vigilar acuerdos de un expediente",
    "Avisa cuando el boletín judicial publique un acuerdo nuevo.",
  ],
  [
    Calendar,
    "Resumen semanal de plazos",
    "Los vencimientos de los próximos 14 días, cada lunes.",
  ],
  [
    FileSearch,
    "Avisar vencimientos de contratos",
    "Pólizas, fianzas y vigencias a 60, 30 y 7 días.",
  ],
  [
    Inbox,
    "Revisar lo que entrega un cliente",
    "Lee los archivos de una solicitud y señala lo que falta.",
  ],
] as const;

export function Scheduled({ firm }: { firm: Firm }) {
  const [adding, add] = useState<[string, string]>();
  const { list, db } = useApp();
  // Work asked for in a chat lives with the agent's schedule, not in the firm.
  const asked = readJobs(
    db.items,
    memberOf({ items: db.items, prefs: firm.p }),
  );
  const jobs = [
    ...firm.data.jobs,
    ...chatJobRows(asked, (id) => list("case").find((m) => m.id === id)?.name),
  ];
  const pause = (id: string, paused: boolean) =>
    asked.some((j) => j.id === id)
      ? persist(asked.map((j) => (j.id === id ? { ...j, paused } : j)))
      : void firm.act({ type: "job", id, paused });
  const create = (name: string, about: string) =>
    firm.act({ type: "new-job", name, about });
  return (
    <>
      <Header title="Despacho">
        {firm.drafter && jobs.length > 0 && (
          <Button
            variant="primary"
            icon={Plus}
            disabled={firm.busy}
            onClick={() => add(["", ""])}
          >
            Programar tarea
          </Button>
        )}
      </Header>
      {jobs.length ? (
        <>
          <SkippedNotice />
          <Note>
            Trabajo que el agente repite por su cuenta. Solo lee y avisa; enviar
            o compartir siempre te pide confirmación.
          </Note>
          <Grid<Job>
            label="Programado"
            rows={jobs}
            keyOf={(j) => j.id}
            columns={[
              [
                "Tarea",
                (j) => (
                  <>
                    <b>{j.name}</b>
                    <small>{j.about}</small>
                  </>
                ),
              ],
              ["Alcance", (j) => j.scope],
              ["Próxima ejecución", (j) => (j.paused ? "En pausa" : j.next)],
              [
                "Último resultado",
                (j) => (
                  <span className="fm-result" data-tone={j.tone}>
                    {j.result}
                    {j.tone === "skipped" && firm.drafter && (
                      <Button
                        variant="link"
                        onClick={() => firm.act({ type: "run-job", id: j.id })}
                      >
                        Ejecutar ahora
                      </Button>
                    )}
                  </span>
                ),
              ],
              [
                "",
                (j) => (
                  <IconButton
                    label={(j.paused ? "Reanudar " : "Pausar ") + j.name}
                    icon={j.paused ? Play : Pause}
                    size="compact"
                    disabled={!firm.drafter}
                    onClick={() => pause(j.id, !j.paused)}
                  />
                ),
              ],
            ]}
          />
        </>
      ) : (
        <section className="fm-starts">
          <h2>No hay tareas programadas</h2>
          <Note>
            El agente puede repetir una revisión y avisarte solo cuando haya
            algo que hacer. Elige un punto de partida y ajústalo antes de
            guardar.
          </Note>
          {starts.map(([Icon, name, about]) => (
            <button
              key={name}
              type="button"
              disabled={!firm.drafter}
              onClick={() => add([name, about])}
            >
              <Icon aria-hidden="true" />
              <span>
                <b>{name}</b>
                <small>{about}</small>
              </span>
              <ChevronRight aria-hidden="true" />
            </button>
          ))}
          <Button
            icon={Plus}
            disabled={!firm.drafter}
            onClick={() => add(["", ""])}
          >
            Describir otra tarea
          </Button>
        </section>
      )}
      {adding && (
        <JobForm start={adding} close={() => add(undefined)} save={create} />
      )}
    </>
  );
}

function JobForm({
  start,
  save,
  close,
}: {
  start: [string, string];
  save: (name: string, about: string) => Promise<unknown>;
  close: () => void;
}) {
  const [[name, about], set] = useState(start);
  return (
    <Modal title="Programar tarea" exit={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await save(name, about)) close();
        }}
      >
        <TextField
          label="Tarea"
          value={name}
          onChange={(e) => set([e.target.value, about])}
          required
        />
        <TextField
          area
          rows={3}
          label="Qué revisa y cada cuándo"
          value={about}
          onChange={(e) => set([name, e.target.value])}
        />
        <div className="fm-foot">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  );
}

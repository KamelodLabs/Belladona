import { useAgentService } from "./service";
import {
  context,
  objective,
  parseSchedule,
  proposeEdits,
  visualize,
} from "./planner";
import { jobs, persist, Response } from "./actions";
import { Controls, notes } from "./agent";
import type { Revision } from "./drafting";
import { infer, report } from "./engine";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ChevronUp,
  Paperclip,
  Plus,
  Copy,
  FilePenLine,
  Lock,
  PanelRight,
  RefreshCw,
  Square,
  Clock3,
  X,
  ChevronRight,
} from "lucide-react";
import type { StoredCitation } from "../../contracts";
import {
  newTurn,
  reduceTurn,
  turnOf,
  type Turn,
  type TurnProposal,
} from "./agent-turn";
import { turnEvents, type Body, type Outcome } from "./turn-stream";
import { apiBase } from "./config";
import { httpTurns, remoteTurn } from "./sse";
import { legacyCitation, verifyQuote, versionOf } from "./citations";
import { applyEdit, contextOf } from "./edits";
import { useStickToBottom } from "./stick";
import { AgentTurn, IconAction, type ProposalView } from "./agent-view";
import {
  accepts,
  memberId,
  memberName,
  reviewEvent,
  SourceReader,
  type PanelSource,
  type Reviewer,
  type SourceView,
} from "../verification";
import {
  Attachments,
  DropOverlay,
  SlashMenu,
  intents,
  slashToken,
  type SlashItem,
} from "./agent-composer";
import {
  toast,
  trackGoal,
  isCurrent,
  inspect,
  useApp,
  go,
  save,
  update,
  visit,
  prefs,
  copy,
} from "./store";
import {
  day,
  row,
  fold,
  lines,
  dateLabel,
  type EntityOf,
  type Item,
  type Message,
} from "./model";
import { A, Btn, Header, Modal, Multi } from "./ui";
import { importFiles } from "./files";
export function Brand() {
  return (
    <svg className="emblem" viewBox="0 0 44 44" aria-hidden="true">
      <rect x="2" y="2" width="40" height="40" rx="12" fill="currentColor" />
      <path
        d="M29.6 16.6c-1.8-2.3-4.4-3.6-7.3-3.6-5.3 0-9.4 4-9.4 8.9s4.1 8.9 9.4 8.9c2.9 0 5.5-1.3 7.3-3.5v-5.2h-6.1"
        fill="none"
        stroke="var(--paper, #fff)"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function answer(
  q: string,
  docs: Item[],
  tasks: Item[],
  matter?: Item,
  // "Según el texto seleccionado" is only true when the user picked sources.
  selection = false,
): Message {
  const key = fold(q);
  const task = tasks
    .filter((t) => t.matter === matter?.id && t.status !== "Hecha")
    .sort((a, b) => a.date!.localeCompare(b.date!))[0];
  if (/vence|vencimiento|termino|plazo procesal/.test(key) && matter)
    return {
      q,
      a: task
        ? task.name +
          " · " +
          dateLabel(task.date) +
          " a las " +
          task.date?.slice(11) +
          ". Verifica la fecha en la agenda."
        : "No hay términos registrados.",
      source: task?.id,
      quote: task?.name,
    };
  const words = (
    key.replace(/renuev/g, "renov").match(/[a-z]{5,}/g) || []
  ).filter(
    (word) =>
      !["contrato", "documento", "expediente", "funciona", "sobre"].includes(
        word,
      ),
  );
  const ranked = docs
    .flatMap((d) =>
      lines(d.text).map((l, i) => ({
        d,
        l,
        score:
          words.filter((w) => fold(l).includes(w.slice(0, 5))).length * 20 +
          Math.min(l.length, 90) / 10 -
          i / 100,
      })),
    )
    .sort((a, b) => b.score - a.score);
  const match = ranked[0];
  if (!match)
    return {
      q,
      a: "No hay texto consultable en esta selección. Elige un expediente o adjunta un DOCX o TXT de demostración.",
    };
  const { d, l } = match;
  const summary = docs
    .map(
      (file) =>
        file.name +
        "\n" +
        lines(file.text)
          .filter((t) => t.length > 24)
          .slice(0, 3)
          .join("\n"),
    )
    .join("\n\n");
  const a = /resum|compar|obligacion|revis/.test(key)
    ? summary +
      "\n\nVerifica los plazos y las obligaciones contra cada original."
    : /cronolog/.test(key)
      ? ranked
          .filter((r) => /\d{4}/.test(r.l))
          .map((r) => r.l)
          .join("\n") || "No encontré fechas explícitas."
      : /redact|escrito/.test(key)
        ? "C. JUEZ\n" +
          (matter?.folio || "") +
          "\n\nAntecedentes\n" +
          l +
          "\n\nSolicito que se tenga por presentado este escrito."
        : /investig|fundamento/.test(key)
          ? "La demo no consulta legislación externa. Este es el fragmento disponible para contrastar con fuentes oficiales.\n\n" +
            l
          : match.score < 10
            ? "No encontré una coincidencia precisa. Prueba con una cláusula, por ejemplo «renovación»."
            : (selection
                ? "Según el texto seleccionado: «"
                : "Según " + d.name + ": «") +
              l +
              "»";
  if (a.startsWith("No encontré")) return { q, a };
  return {
    q,
    a,
    quote: l,
    source: d.id,
    sourceText: d.text,
    revision: d.versions?.length || 0,
  };
}
export function Assistant() {
  const { current, id, page, tab, get, list } = useApp();
  const chat = current?.kind === "chat" ? current : undefined;
  const context = current?.kind === "case" ? current.id : chat?.matter;
  const tool = get(tab);
  return (
    <>
      <Header title={chat?.name || "Agente"}>
        <Btn className="outline" onClick={() => inspect("history")}>
          <Clock3 />
          Historial
        </Btn>
        {(chat || tool || context) && (
          <Btn
            label="Nueva conversación"
            onClick={() => go("/assistant/new/" + crypto.randomUUID())}
          >
            <Plus />
          </Btn>
        )}
      </Header>
      <Chat
        key={page + id + tab}
        draftId={id === "new" && tab ? "new-" + tab : undefined}
        initial={context}
        chat={chat}
        prompt={tool?.text}
      />
      {!chat && !tool && (
        <span className="visually-hidden">
          {list("case").length} expedientes
        </span>
      )}
    </>
  );
}
export function Chat({
  draftId,
  initial,
  chat,
  prompt = "",
  document,
  onQuote,
  inline = false,
  initialIds,
  studio,
}: {
  initial?: string;
  chat?: EntityOf<"chat">;
  prompt?: string;
  document?: EntityOf<"doc">;
  onQuote?: (q: string) => void;
  inline?: boolean;
  draftId?: string;
  initialIds?: string[];
  studio?: {
    passage?: React.ReactNode;
    revision?: Revision;
    begin?: () => void;
  };
}) {
  const { list, get, p } = useApp();
  const managed = useAgentService();
  const embedded = inline || !!onQuote;
  const [expanded, expand] = useState(false);
  const [passageOpen, showPassage] = useState(false);
  const readingPassage =
    !!studio?.passage && passageOpen && expanded && !studio.revision;
  const revision = studio?.revision;
  const editing = !!revision;
  const threads = studio
    ? list("chat").filter(
        (c) =>
          c.parent === document?.id &&
          (c.matter || "") === (document?.matter || ""),
      )
    : [];
  const [draftKey, setDraftKey] = useState(
    "draft:" +
      (draftId ||
        chat?.id ||
        document?.id ||
        initialIds?.join("-") ||
        initial ||
        "general"),
  );
  const rememberScope = !studio && !embedded && !initialIds && !prompt;
  const contextKey = draftKey + ":context";
  const [restored] = useState(() => {
    if (!rememberScope || !sessionStorage.getItem(draftKey)) return;
    const raw = sessionStorage.getItem(contextKey);
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (
        typeof data?.matter === "string" &&
        (!(chat || initial) || data.matter === (initial || "")) &&
        Array.isArray(data.ids) &&
        data.ids.every((id: unknown) => typeof id === "string")
      )
        return { matter: data.matter as string, ids: data.ids as string[] };
    } catch {
      // Preserve the text when the accompanying context cannot be read.
    }
    return { matter: initial || "", ids: [] as string[], invalid: true };
  });
  const [activeMatter, setMatter] = useState(initial || restored?.matter || ""),
    matter = studio ? document?.matter || "" : activeMatter,
    [ids, choose] = useState(
      restored?.ids ||
        chat?.ids ||
        initialIds ||
        (document ? [document.id] : []),
    ),
    [q, write] = useState(
      () => prompt || sessionStorage.getItem(draftKey) || "",
    ),
    [pick, show] = useState(""),
    [live, setLive] = useState<{
      key: string;
      turn: Turn;
      message?: Message;
    }>(),
    // The reader shows the citations of one message, or one loose passage.
    [source, view] = useState<{
      message?: number;
      index: number;
      proposal?: PanelSource;
    }>(),
    [chatId, identify] = useState(chat?.id),
    [caret, setCaret] = useState(0),
    [slashPick, pickSlash] = useState(0),
    [slashClosed, closeSlash] = useState(-1),
    [dragging, drag] = useState(false);
  // Matters behind the question the agent is asking, in the order of its choices.
  const choices = useRef<string[]>([]);
  const pending = live?.turn.phase === "running" ? live : undefined;
  const slashId = useId();
  const dragDepth = useRef(0);
  const { ref: scroller, away, jump } = useStickToBottom();
  function clarify(ids: string[]) {
    choices.current = ids;
    if (!ids.length)
      setLive((l) => (l?.turn.phase === "awaiting_input" ? undefined : l));
  }
  const [invalidScope, confirmScope] = useState(!!restored?.invalid);
  useEffect(() => {
    if (!rememberScope || (chatId && !chat) || invalidScope) return;
    if (q.trim())
      sessionStorage.setItem(contextKey, JSON.stringify({ matter, ids }));
    else sessionStorage.removeItem(contextKey);
  }, [rememberScope, chatId, chat, invalidScope, q, contextKey, matter, ids]);
  const missingMatter =
    !!matter && !list("case").some((item) => item.id === matter);
  const opened = get(chatId);
  const current = studio
      ? threads.find((c) => c.id === chatId)
      : opened?.kind === "chat"
        ? opened
        : undefined,
    messages = (current?.messages || []).filter(
      (m) =>
        !studio ||
        ((m.scope === undefined || m.scope === matter) &&
          (!m.source || (get(m.source)?.matter || "") === matter)),
    );
  // In Studio an empty matter means unassigned, never the entire firm.
  const unassigned = studio && !matter;
  const all = list("doc").filter((d) =>
    studio ? (d.matter || "") === matter : !matter || d.matter === matter,
  );
  const [sourceQuery, setSourceQuery] = useState("");
  const matches = all.filter((file) =>
    fold(file.name + " " + (get(file.matter)?.folio || "")).includes(
      fold(sourceQuery.trim()),
    ),
  );
  const selected = all.filter((d) => ids.includes(d.id));
  const timer = useRef<AbortController | null>(null);
  const [error, fail] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (editing && !revision?.parked)
      area.current?.focus({ preventScroll: true });
  }, [editing, revision?.reviewing, revision?.parked]);
  function switchThread(id: string) {
    if (!document) return;
    const thread = threads.find((t) => t.id === id);
    const key = "draft:" + (thread?.id || document.id);
    setDraftKey(key);
    write(sessionStorage.getItem(key) || "");
    identify(thread?.id);
    choose(thread?.ids || [document.id]);
    clarify([]);
    fail("");
    view(undefined);
    area.current?.focus();
  }
  const mounted = useRef(true),
    background = useRef(false),
    fetching = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // A local answer finishes by itself; only a model request is cut short.
      if (fetching.current && !background.current) timer.current?.abort();
    };
  }, []);
  const fresh = !messages.length && !live;
  // A finished turn belongs to its thread: leaving for another one drops it.
  const savedKeys = useRef<(string | undefined)[]>([]);
  useEffect(() => {
    savedKeys.current = messages.map((m) => m.key);
  });
  useEffect(() => {
    setLive((l) =>
      l && l.turn.phase !== "running" && !savedKeys.current.includes(l.key)
        ? undefined
        : l,
    );
  }, [chatId]);
  /** Runs one turn: its events go through the reducer and the view follows. */
  async function play(
    key: string,
    controller: AbortController,
    question: string,
    holder: { message?: Message },
    work: (emit: (body: Body) => void) => Promise<Outcome | undefined>,
  ) {
    timer.current = controller;
    let turn = newTurn(question);
    const events = apiBase
      ? remoteTurn(
          httpTurns(apiBase),
          chatId || "",
          question,
          ids,
          controller.signal,
        )
      : turnEvents({
          turnId: crypto.randomUUID(),
          chatId: chatId || "",
          question,
          signal: controller.signal,
          // Reduced motion, or nobody watching: no pauses.
          pace: () =>
            !mounted.current ||
            matchMedia("(prefers-reduced-motion: reduce)").matches
              ? 0
              : 1,
          work,
        });
    for await (const event of events) {
      turn = reduceTurn(turn, event);
      if (mounted.current && timer.current === controller)
        setLive({ key, turn, message: holder.message });
    }
    return turn;
  }
  async function ask(
    question: string,
    forced?: string,
    retry = false,
    replace?: Message,
  ) {
    if (!question.trim() || pending || invalidScope) return;
    if (rememberScope && missingMatter) {
      fail("El expediente ya no está disponible. Elige otro alcance.");
      return;
    }
    if (p.role === "Lector") {
      fail("Tu perfil es de solo lectura.");
      return;
    }
    fail("");
    const key = fold(question);
    if (
      !studio &&
      !embedded &&
      fresh &&
      matter &&
      selected.some((d) => d.matter !== matter)
    ) {
      fail("Hay fuentes de otro expediente. Retíralas antes de consultar.");
      return;
    }
    if (ids.length !== selected.length) {
      choose(selected.map((d) => d.id));
      fail(
        "Se quitaron archivos no disponibles en este expediente. Revisa la selección antes de enviar.",
      );
      return;
    }
    const inferred = context(
      question,
      [...list("case"), ...list("client"), ...list("doc")],
      matter,
      ids,
    );
    if (!studio && !forced && inferred.choices.length) {
      write(question);
      const names = inferred.choices.map(
        (id) => get(id)?.name + " · " + get(id)?.folio,
      );
      await play(
        "ask-" + crypto.randomUUID(),
        new AbortController(),
        question,
        {},
        async () => {
          choices.current = inferred.choices;
          return {
            ask: { prompt: "¿A qué asunto te refieres?", choices: names },
          };
        },
      );
      return;
    }
    clarify([]);
    const scope = forced ?? inferred.id;
    if (
      ((studio || (matter && (embedded || fresh))) && scope !== matter) ||
      (studio && inferred.choices.length)
    ) {
      fail(
        "Para consultar otro expediente, abre una conversación desde ese asunto.",
      );
      return;
    }
    const remembered = notes(p, scope);
    const docs = ids.length
      ? selected
      : unassigned
        ? []
        : list("doc").filter(
            (d) => (!scope || d.matter === scope) && d.type !== "agent-report",
          );
    const tasks = list("task")
      .filter((t) => !unassigned && (scope ? t.matter === scope : !ids.length))
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    const history = messages.filter(
      (m) =>
        m !== replace &&
        (m.scope === scope || (m.scope === undefined && matter === scope)),
    );
    const prior = history.at(-1);
    const learned = list("tool").find(
      (t) =>
        (t.parent?.startsWith("reply-") || t.type === "skill") &&
        key.includes(fold(t.name)),
    );
    const follow =
      !!prior &&
      prior.scope === scope &&
      /\b(eso|esto|lo anterior|conviertelo|hazlo|procede|encargate|ahora|programalo|repitelo|pasalo|lo mismo)\b/.test(
        key,
      );
    const request = [learned?.text, follow ? prior.q : "", question]
      .filter(Boolean)
      .join("\n");
    const controller = new AbortController();
    // A regenerated answer takes over the row of the one it replaces.
    const replyKey = replace
      ? replace.key || "m" + messages.indexOf(replace)
      : "reply-" + crypto.randomUUID();
    const holder: { message?: Message } = {};
    const item =
      (current && (current.matter || "") === scope ? current : undefined) ||
      row("chat", question.slice(0, 52), {
        matter: scope,
        ids,
        parent: document?.id,
      });
    const remember = question
      .trim()
      .match(
        /^(?:recuerda(?: que)?|ten en cuenta que|mi preferencia es|prefiero)[,: ]+(.+)/i,
      );
    const plan = jobs(p);
    const last = plan.find(
      (j) => j.matter === scope && j.id === history.findLast((m) => m.job)?.job,
    );
    const operation =
      /^(cancela (?:la )?(?:programacion|tarea|automatizacion)|pausa|deten|suspende|reactiva|reanuda|ejecuta ahora|ejecutala ahora|ejecutalo ahora|cambial[ao]|muevel[ao]|reprograma)/.test(
        key,
      );
    const schedule = parseSchedule(
      operation && last ? "programa " + question : question,
    );
    const goal =
      !remember &&
      !key.startsWith("olvida ") &&
      !schedule &&
      !operation &&
      objective(question, prior);
    const calendar =
      /agenda|pendientes|vencimientos|tareas|que vence|mis plazos/.test(key);
    const ui = visualize(
      learned ? learned.text + " " + question : question,
      docs,
    );
    const edits =
      learned || remember || schedule || operation || goal
        ? []
        : proposeEdits(question, docs);
    const work = async (
      emit: (body: Body) => void,
    ): Promise<Outcome | undefined> => {
      let message: Message;
      if (/^olvida (?:que |mi preferencia )?/.test(key)) {
        const term = key
          .replace(/^olvida (?:que |mi preferencia )?/, "")
          .trim();
        const matches = remembered.filter((n) => fold(n).includes(term));
        if (term.length < 3 || matches.length !== 1) {
          fail("Especifica una única nota guardada para olvidarla.");
          return;
        }
        prefs({
          ["notes-" + scope]: JSON.stringify(
            remembered.filter((n) => n !== matches[0]),
          ),
        });
        message = {
          q: question,
          a: "Nota eliminada de la memoria.",
          steps: ["Actualizar memoria"],
        };
      } else if (operation && !last) {
        fail("Abre Programaciones para elegir la tarea que quieres cambiar.");
        return;
      } else if (operation && last) {
        if (
          last.seen &&
          !/^(pausa|cancela|deten|suspende|reactiva|reanuda)/.test(key)
        ) {
          fail(
            "Esta regla responde a documentos nuevos. Puedes pausarla o reanudarla.",
          );
          return;
        }
        if (
          schedule?.next &&
          last.repeat === "Semanal" &&
          schedule.repeat === "Una vez" &&
          !/lunes|martes|miercoles|jueves|viernes|sabado|domingo|manana|hoy|una vez/.test(
            key,
          )
        ) {
          const d = new Date(last.next);
          d.setHours(
            Number(schedule.next.slice(11, 13)),
            Number(schedule.next.slice(14, 16)),
          );
          while (d <= new Date()) d.setDate(d.getDate() + 7);
          schedule.next = day(0, d) + "T" + schedule.next.slice(11);
        }
        const patch = /^(cancela|pausa|deten|suspende)/.test(key)
          ? { paused: true }
          : /^(reactiva|reanuda)/.test(key)
            ? { paused: false }
            : /^ejecuta/.test(key)
              ? { manual: true }
              : schedule?.next
                ? {
                    ...schedule,
                    repeat:
                      schedule.repeat === "Una vez" &&
                      last.repeat !== "Una vez" &&
                      !/una vez/.test(key)
                        ? last.repeat
                        : schedule.repeat,
                    paused: false,
                  }
                : undefined;
        if (!patch) {
          fail("Indica la nueva fecha y hora.");
          return;
        }
        persist(plan.map((j) => (j.id === last.id ? { ...j, ...patch } : j)));
        message = { q: question, a: "Programación actualizada", job: last.id };
      } else if (schedule && !remember) {
        if (unassigned && !ids.length) {
          fail("Adjunta un documento para programar el informe.");
          return;
        }
        if (!schedule.next) {
          fail(
            "¿Cuándo? Añade una hora y una fecha futura, por ejemplo «mañana a las 9».",
          );
          area.current?.focus();
          return;
        }
        const reference = history.findLast((m) => !m.job);
        const task =
          reference &&
          /programalo|repitelo|hazlo|lo mismo|ese informe|este informe|^cada /.test(
            key,
          )
            ? reference.recipe || reference.q
            : question;
        const existing = plan.find(
          (j) =>
            j.goal === task &&
            JSON.stringify(j.ids) === JSON.stringify(ids) &&
            j.next === schedule.next &&
            j.matter === scope &&
            j.repeat === schedule.repeat &&
            !j.paused,
        );
        const j = existing || {
          id: crypto.randomUUID(),
          matter: scope,
          goal: task,
          reminder: /recuerdame|avisame|notificame|recordatorio|alertame/.test(
            key,
          ),
          seen:
            schedule.repeat === "Documento nuevo"
              ? list("doc").map((d) => d.id)
              : undefined,
          chat: item.id,
          ids,
          ...schedule,
        };
        if (!existing) persist([j, ...plan]);
        message = {
          q: question,
          job: j.id,
          a: j.goal + " · " + j.next,
          steps: [
            existing
              ? "Programación existente"
              : "Programación guardada en este navegador",
          ],
        };
      } else if (
        /(busca|recupera|encuentra|retoma|recuerda).*(conversacion|sesion|hablamos|chat)/.test(
          key,
        )
      ) {
        const terms = key
          .split(/\W+/)
          .filter(
            (w) =>
              w.length > 3 &&
              !/^(busca|recupera|encuentra|retoma|conversacion|sesion|hablamos|chat|sobre|donde|anterior|recuerda)/.test(
                w,
              ),
          );
        const matches = (studio ? threads : list("chat"))
          .filter(
            (c) =>
              c.id !== chatId &&
              (!scope || scope === c.matter) &&
              terms.every((w) =>
                fold(c.name + " " + JSON.stringify(c.messages)).includes(w),
              ),
          )
          .slice(0, 6);
        message = {
          q: question,
          a: matches.length
            ? matches.map((m) => m.name).join("\n")
            : "Sin conversaciones coincidentes.",
          recall: matches.length ? matches.map((m) => m.id) : undefined,
        };
      } else if (!goal && calendar && !ui) {
        const date = key.includes("manana")
          ? day(1)
          : key.includes("hoy")
            ? day()
            : undefined;
        const results = tasks.filter(
          (t) =>
            (!date || t.date?.startsWith(date)) &&
            (!/pendiente|vence/.test(key) || t.status !== "Hecha"),
        );
        message = {
          q: question,
          a:
            results.map((t) => t.name + " · " + t.date).join("\n") ||
            "Sin tareas",
          tasks: results.map((t) => t.id),
          steps: ["Consultar agenda"],
        };
      } else if (remember) {
        prefs({
          ["notes-" + scope]: JSON.stringify([
            ...new Set([...remembered, remember[1]]),
          ]),
        });
        message = {
          q: question,
          a:
            "Guardado en la memoria de " +
            (get(scope)?.name || "este despacho") +
            ".",
          steps: ["Guardar nota"],
        };
      } else if (/que recuerdas|mis notas|mi memoria/.test(key)) {
        message = {
          q: question,
          a: remembered.join("\n") || "Sin notas en este ámbito.",
          steps: ["Consultar memoria"],
        };
      } else if (edits.length) {
        const doc = docs.find((d) => d.id === edits[0].docId)!;
        const around = contextOf(doc.text, edits[0].before);
        message = {
          q: question,
          a:
            edits.length === 1
              ? "Propongo un cambio en «" +
                doc.name +
                "». Revisa la comparación y decide si aplicarlo."
              : "Propongo " +
                edits.length +
                " cambios. Revisa cada comparación y decide si aplicarlos.",
          steps: [
            "Buscar en " + docs.length + " documentos",
            "Preparar cambios propuestos",
          ],
          source: doc.id,
          quote: (
            (around?.head ?? "") +
            edits[0].before +
            (around?.tail ?? "")
          ).trim(),
          sourceText: doc.text,
          revision: doc.versions?.length || 0,
          proposals: edits.map((edit, i) => ({
            proposalId: "p" + (i + 1),
            ...edit,
          })),
        };
      } else if (managed) {
        background.current = goal;
        fetching.current = true;
        const release = goal ? trackGoal(question, controller) : undefined;
        let step = "";
        let count = 0;
        const begin = (label: string, kind: "read" | "tool" | "reasoning") => {
          if (step) emit({ type: "step_done", stepId: step, ok: true });
          step = "w" + ++count;
          emit({ type: "step_start", stepId: step, kind, label });
        };
        begin("Analizar el objetivo", "reasoning");
        try {
          message = await infer(
            request,
            scope || ids.length || key.includes("todo el despacho") ? docs : [],
            scope || key.includes("todo el despacho") ? tasks : [],
            [
              ...remembered,
              p.instructions || "",
              ...history
                .slice(0, -4)
                .slice(-40)
                .map((m) => m.q + " · " + m.a.slice(0, 240)),
            ],
            history,
            controller.signal,
            (label) =>
              begin(
                label.replace("Consultando", "Consultar"),
                label.includes("documentos") ? "read" : "tool",
              ),
          );
          message.generated = true;
          message.steps = ["Analizar el objetivo", ...(message.steps ?? [])];
          if (step) emit({ type: "step_done", stepId: step, ok: true });
        } finally {
          release?.();
          fetching.current = false;
          if (timer.current === controller) background.current = false;
        }
        if (timer.current !== controller || controller.signal.aborted) return;
        if (
          (current && !isCurrent(current)) ||
          (get(scope) && !isCurrent(get(scope)!)) ||
          docs.some((doc) => !isCurrent(doc))
        ) {
          const notice =
            "La conversación o sus fuentes cambiaron. Revisa el contexto y vuelve a enviar.";
          if (mounted.current) fail(notice);
          else toast(notice);
          return;
        }
      } else if (goal || /agenda|pendientes|vencimientos/.test(key)) {
        message = {
          q: question,
          a: report(request, docs, tasks, remembered),
          steps: [
            "Leer " + docs.length + " documentos",
            "Comprobar agenda",
            "Preparar informe",
          ],
        };
      } else {
        message = answer(request, docs, tasks, get(scope), ids.length > 0);
        message.steps = [
          "Buscar en " + docs.length + " documentos",
          "Contrastar la cita",
        ];
        if (remembered.length && message.a.startsWith("No encontr")) {
          const related = remembered.filter((n) =>
            key.split(/\s+/).some((w) => w.length > 4 && fold(n).includes(w)),
          );
          if (related.length)
            message = {
              q: question,
              a: related.join("\n"),
              steps: ["Consultar memoria"],
            };
        }
        if (p.tone === "Conciso")
          message.a = message.a.split("\n\n").slice(0, 2).join("\n\n");
      }
      message.q = question;
      message.scope = scope;
      message.key = "reply-" + crypto.randomUUID();
      if (
        !message.job &&
        !remember &&
        !message.tasks &&
        !message.recall &&
        !managed &&
        !message.ui &&
        ui
      ) {
        if (
          ui.kind === "table" ||
          ui.kind === "timeline" ||
          ui.kind === "checklist"
        ) {
          delete message.source;
          delete message.quote;
          delete message.sourceText;
          message.steps = [
            "Revisar " + docs.length + " documentos",
            "Organizar resultados",
          ];
        }
        message.ui = ui;
        message.a = ui.rows.map((r) => r.join(" · ")).join("\n");
      }
      if (learned)
        message.steps = [
          ...(message.steps || []),
          "Aplicar skill · " + learned.name,
        ];
      if (!studio && !current && !scope && !ids.length && message.source)
        message.scope = get(message.source)?.matter || scope;
      if (!studio && mounted.current) setMatter(message.scope || "");
      if (
        goal &&
        !message.job &&
        !remember &&
        !/que recuerdas|mis notas|mi memoria/.test(key)
      ) {
        const title =
          follow && get(scope) ? get(scope)!.name : question.slice(0, 58);
        message.recipe = follow
          ? "Informe · " + title + " — " + prior.q
          : question;
        const doc = row("doc", "Informe · " + title, {
          matter: scope,
          text: message.a,
          type: "agent-report",
        });
        save(doc, "Informe preparado", mounted.current);
        message.artifact = doc.id;
      }
      message.citations = legacyCitation(message, get(message.source));
      if (!retry) {
        if (sessionStorage.getItem(draftKey)?.trim() === question.trim()) {
          sessionStorage.removeItem(draftKey);
          sessionStorage.removeItem(contextKey);
        }
        write("");
      }
      // The live row and the saved message share one key, so React keeps the node.
      message.key = replyKey;
      holder.message = message;
      return { message };
    };
    const turn = await play(replyKey, controller, question, holder, work);
    if (mounted.current && timer.current === controller) {
      if (turn.phase === "error" || (turn.phase === "stopped" && !turn.text))
        setLive(undefined);
    }
    if (turn.phase === "error") {
      // A refusal already told the user why; a failure keeps the question.
      if (turn.error)
        if (mounted.current)
          fail(
            turn.error.message +
              " Conservamos tu consulta. Inténtalo de nuevo.",
          );
        else toast("Objetivo interrumpido. Inténtalo de nuevo.");
      return;
    }
    // The backend answers from its own side; the saved message is what the stream built.
    const produced =
      holder.message ??
      (apiBase && turn.text
        ? {
            q: question,
            a: turn.text,
            key: replyKey,
            steps: turn.steps.map((x) => x.label),
          }
        : undefined);
    if (turn.phase === "awaiting_input" || !produced) return;
    if (!turn.text && turn.phase === "stopped") {
      if (mounted.current && !retry) {
        write((now) => now || question);
        if (!sessionStorage.getItem(draftKey))
          sessionStorage.setItem(draftKey, question);
      }
      return;
    }
    const whole = turn.phase === "complete";
    const saved: Message = {
      ...produced,
      a: whole ? produced.a : turn.text,
      ...(whole
        ? {}
        : {
            stopped: true,
            source: undefined,
            quote: undefined,
            sourceText: undefined,
            revision: undefined,
          }),
      citations: turn.citations.length ? turn.citations : undefined,
      unsourced: turn.unsourced.length ? turn.unsourced : undefined,
      proposals: turn.proposals.length
        ? turn.proposals.map(({ state, ...proposal }) =>
            state === "pending" ? proposal : { ...proposal, state },
          )
        : undefined,
    };
    const earlier = item === current ? item.messages || [] : [];
    const at = replace ? earlier.indexOf(replace) : -1;
    save(
      {
        ...item,
        messages:
          at < 0
            ? [...earlier, saved]
            : earlier.map((m, i) => (i === at ? saved : m)),
        matter: studio ? matter : saved.scope,
        ids,
        tag:
          current?.tag === "Secundario"
            ? "Secundario"
            : goal
              ? "Objetivo"
              : "Consulta",
      },
      "Consulta guardada",
      true,
    );
    if (!mounted.current) return;
    identify(item.id);
    if (studio) setDraftKey("draft:" + item.id);
    if (!embedded && item !== current) visit(item);
  }
  function applyTool(d: Item, base = q) {
    show("");
    if (d.tag === "Tabular") {
      const r = row("review", d.name, {
        ids: ids.length ? ids : all.map((x) => x.id),
        matter,
        columns: lines(d.text),
      });
      save(r);
      visit(r);
      return;
    }
    const next = [d.text || d.name, base].filter(Boolean).join("\n\n");
    write(next);
    sessionStorage.setItem(draftKey, next);
    area.current?.focus();
  }
  const citationsOf = (m: Message) =>
    m.citations ?? legacyCitation(m, get(m.source));
  const docOf = (c: StoredCitation) =>
    c.source.type === "document" ? c.source.docId : "";
  /** The text of the cited version, with the page it sits on. */
  function textOf(m: Message, c: StoredCitation) {
    if (c.source.type === "authority") return c.text ?? c.quote ?? "";
    const doc = get(c.source.docId);
    return (
      c.text ??
      (m.source === c.source.docId ? m.sourceText : undefined) ??
      (doc ? versionOf(doc, c.source.version).text : "")
    );
  }
  /** Whether the quote is where the citation says: on its page, verbatim. */
  function foundIn(c: StoredCitation, text: string) {
    const pages = text.split("\f");
    const page = c.source.type === "document" ? c.source.page : undefined;
    return (
      c.checks.verbatim.result === "passed" &&
      verifyQuote((page && pages[page - 1]) || text, c.quote ?? "").verified
    );
  }
  function sourceView(m: Message, c: StoredCitation): SourceView {
    const text = textOf(m, c);
    if (c.source.type === "authority")
      return {
        name: c.source.title,
        label: 1,
        text,
        found: foundIn(c, text),
      };
    const doc = get(c.source.docId);
    if (!doc) return { name: "Documento no disponible", label: 1, text };
    const exact = m.source === c.source.docId && m.revision !== undefined;
    return {
      name: doc.name,
      label: exact ? m.revision! + 1 : versionOf(doc, c.source.version).label,
      text,
      found: foundIn(c, text),
    };
  }
  function panelOf(m: Message, c: StoredCitation): PanelSource {
    const view = sourceView(m, c);
    // A paged extraction separates pages with a form feed.
    const pages = view.text!.split("\f");
    const page = c.source.type === "document" ? c.source.page : undefined;
    const text = (page && pages[page - 1]) || view.text!;
    const found = verifyQuote(text, c.quote ?? "");
    return {
      docId: docOf(c),
      name: view.name,
      label: view.label,
      text,
      pages: pages.length > 1 ? pages.length : undefined,
      found: foundIn(c, view.text!),
      quote: found.range
        ? text.slice(found.range.from, found.range.to)
        : (c.quote ?? ""),
      citation: c,
    };
  }
  /** Tasks open in their own view; the reader steps through the rest. */
  const readable = (m: Message) =>
    citationsOf(m).filter((c) => get(docOf(c))?.kind !== "task");
  function openSource(m: Message, i: number) {
    const cite = citationsOf(m)[i];
    if (get(docOf(cite))?.kind === "task") return visit(get(docOf(cite))!);
    view({
      message: messages.indexOf(m),
      index: readable(m).indexOf(cite),
    });
  }
  const read = source?.message !== undefined && messages[source.message];
  const panel = source?.proposal
    ? [source.proposal]
    : read
      ? readable(read).map((c) => panelOf(read, c))
      : [];
  /** Only a person writes their state on a citation, and it is saved. */
  function reviewer(m: Message | undefined): Reviewer | undefined {
    if (!m || !current) return undefined;
    const members = list("member");
    const who = {
      by: memberId(p, members),
      name: (by: string) => memberName(by, p, members),
    };
    if (p.role === "Lector") return who;
    return {
      ...who,
      // The server must set `by` and `at` from the session, not from here.
      onReview: (citation, human) =>
        accepts(
          citation,
          human,
          sourceView(m, citation as StoredCitation).found!,
        ) &&
        void save(
          {
            ...current,
            messages: (current.messages ?? []).map((x) =>
              x === m
                ? {
                    ...x,
                    citations: citationsOf(x).map((c) =>
                      c.id === citation.id ? { ...c, human } : c,
                    ),
                  }
                : x,
            ),
          },
          reviewEvent(citation, human),
          true,
        ),
    };
  }
  function proposalView(proposal: TurnProposal): ProposalView {
    const doc = get(proposal.docId);
    return {
      name: doc?.name ?? "Documento no disponible",
      ...contextOf(doc?.text, proposal.before),
      canApply: doc?.kind === "doc" && !doc.trash && p.role !== "Lector",
    };
  }
  function viewProposal(proposal: TurnProposal) {
    const doc = get(proposal.docId);
    if (doc?.kind !== "doc") return;
    view({
      index: 0,
      proposal: {
        docId: doc.id,
        name: doc.name,
        text: doc.text ?? "",
        quote: proposal.before,
        found: (doc.text ?? "").includes(proposal.before),
        label: (doc.versions?.length ?? 0) + 1,
      },
    });
  }
  /** Accepting writes the change into the document; both outcomes are remembered. */
  function decide(
    m: Message | undefined,
    action: "accept" | "reject",
    only?: string,
  ) {
    if (!m || !current) return;
    const open = (m.proposals ?? []).filter(
      (pr) => !pr.state && (!only || pr.proposalId === only),
    );
    const done = new Map<string, "accepted" | "rejected">();
    if (action === "reject")
      for (const pr of open) done.set(pr.proposalId, "rejected");
    else {
      const edited = new Map<string, Item>();
      for (const pr of open) {
        const doc = edited.get(pr.docId) ?? get(pr.docId);
        const next = doc?.kind === "doc" && applyEdit(doc, pr.before, pr.after);
        if (!doc || !next) {
          toast("El texto cambió. Abre el documento para revisar este cambio.");
          continue;
        }
        edited.set(pr.docId, {
          ...doc,
          text: next.text,
          json: next.json ?? doc.json,
        });
        done.set(pr.proposalId, "accepted");
      }
      for (const [id, doc] of edited) {
        const before = get(id);
        if (before?.kind !== "doc") continue;
        update(
          id,
          {
            text: doc.text,
            json: doc.json,
            // The replaced text keeps the version the citations point to.
            versions: [
              ...(before.versions ?? []),
              {
                name: before.name,
                text: before.text ?? "",
                json: before.json,
                paper: before.paper,
                at: before.at,
                author: p.name,
                label: "Antes del cambio del agente",
              },
            ],
          },
          "Cambio del agente aplicado",
        );
      }
    }
    if (!done.size) return;
    save(
      {
        ...current,
        messages: (current.messages ?? []).map((x) =>
          x === m
            ? {
                ...x,
                proposals: x.proposals?.map((pr) =>
                  done.has(pr.proposalId)
                    ? { ...pr, state: done.get(pr.proposalId) }
                    : pr,
                ),
              }
            : x,
        ),
      },
      "",
      true,
    );
  }
  const scopeLocked = !!chatId || !!initial || (!!ids.length && !missingMatter);
  const scopeWhy =
    chatId || initial
      ? "El expediente queda fijo mientras dure la conversación, para que cada respuesta use sus propias fuentes."
      : "Con fuentes elegidas, la consulta usa su expediente. Quítalas para elegir otro.";
  const slash = !studio ? slashToken(q, caret) : undefined;
  const slashItems: SlashItem[] =
    slash && slash.from !== slashClosed
      ? [
          ...intents.map((intent) => ({
            id: intent.label,
            label: intent.label,
            hint: "Acción",
            run: () => insertLead(intent.lead),
          })),
          ...list("tool").map((tool) => ({
            id: tool.id,
            label: tool.name,
            hint: "Skill",
            run: () => applyTool(tool, withoutToken()),
          })),
        ]
          .filter((item) => fold(item.label).includes(fold(slash.query)))
          .slice(0, 8)
      : [];
  const slashOpen = slashItems.length > 0;
  const slashActive = Math.min(slashPick, slashItems.length - 1);
  function withoutToken() {
    return slash ? q.slice(0, slash.from) + q.slice(caret) : q;
  }
  function insertLead(lead: string) {
    const next =
      withoutToken().slice(0, slash?.from ?? 0) +
      lead +
      withoutToken().slice(slash?.from ?? 0);
    const at = (slash?.from ?? 0) + lead.length;
    write(next);
    sessionStorage.setItem(draftKey, next);
    setCaret(at);
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(at, at);
    });
  }
  const sheetKey = JSON.stringify([chatId, matter]);
  const [sheets, setSheets] = useState<
    Record<string, { title: string; text: string; open: boolean }>
  >(() => {
    if (!chat || embedded || studio) return {};
    try {
      const stored = JSON.parse(
        sessionStorage.getItem("sheet:" + sheetKey) || "null",
      );
      if (
        typeof stored?.title === "string" &&
        typeof stored?.text === "string"
      ) {
        return {
          [sheetKey]: {
            title: stored.title,
            text: stored.text,
            open: stored.open === true,
          },
        };
      }
    } catch {
      /* A malformed draft must never block access to a conversation. */
    }
    return {};
  });
  const [sheetWidth, resizeSheet] = useState(48);
  const sheet = sheets[sheetKey];
  useEffect(() => {
    if (sheet && chatId)
      sessionStorage.setItem("sheet:" + sheetKey, JSON.stringify(sheet));
  }, [sheet, chatId, sheetKey]);
  const excerpts = messages.flatMap((msg) => {
    if (
      !sheet ||
      !msg.source ||
      !msg.quote?.trim() ||
      (msg.scope ?? matter) !== matter
    )
      return [];
    const doc = all.find((d) => d.id === msg.source);
    if (
      !doc ||
      !doc.text?.includes(msg.quote) ||
      doc.text !== msg.sourceText ||
      msg.revision !== (doc.versions?.length || 0)
    )
      return [];
    const citation =
      "«" + msg.quote + "» — " + doc.name + ", versión " + (msg.revision + 1);
    return sheet.text.includes(citation) ? [] : [citation];
  });
  const writing = !!sheet?.open && !embedded && !studio;
  const sheetArea = useRef<HTMLTextAreaElement>(null);
  function updateSheet(change: Partial<NonNullable<typeof sheet>>) {
    setSheets((old) => ({
      ...old,
      [sheetKey]: {
        ...(old[sheetKey] ?? { title: "", text: "", open: true }),
        ...change,
      },
    }));
  }
  function openSheet(reply?: Message) {
    updateSheet({
      open: true,
      ...(reply
        ? {
            title: sheet?.title ?? reply.q.slice(0, 70),
            text: [sheet?.text, reply.a].filter(Boolean).join("\n\n"),
          }
        : {}),
    });
    requestAnimationFrame(() => {
      const el = sheetArea.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }
  const caseItem = matter ? get(matter) : undefined;
  const client = caseItem?.client ? get(caseItem.client) : undefined;
  const nextTask = matter
    ? list("task")
        .filter((t) => t.matter === matter && t.status !== "Hecha")
        .sort((a, b) => (a.date || "").localeCompare(b.date || ""))[0]
    : undefined;

  return (
    <div
      className={
        "chatwrap " +
        (embedded ? "embedded" : "") +
        (studio ? " studioAgent" : "")
      }
      data-side={
        !!studio &&
        ((expanded && !editing) || (revision?.hasSelection && !revision.parked))
      }
      data-open={editing || expanded}
      data-passage={readingPassage}
      ref={revision?.panel}
      data-command={editing && !revision?.parked}
      data-reviewing={revision?.reviewing}
      role={studio ? "region" : undefined}
      aria-label={studio ? "Agente del documento" : undefined}
      onKeyDown={(e) => {
        if (
          !studio ||
          e.key !== "Escape" ||
          e.nativeEvent.isComposing ||
          pick ||
          source
        )
          return;
        e.stopPropagation();
        if (revision) revision.escape();
        else {
          showPassage(false);
          expand(false);
          area.current?.blur();
        }
      }}
    >
      {revision?.parked ? (
        <Btn className="outline" onClick={revision.resume}>
          Retomar propuesta
        </Btn>
      ) : null}
      <div
        hidden={revision?.parked}
        data-writing={writing}
        className={"conversation " + (fresh ? "fresh" : "")}
      >
        {!embedded && !studio && sheet && !writing && (
          <Btn onClick={() => openSheet()}>Retomar borrador</Btn>
        )}
        {studio && !editing && expanded && (
          <div className="between threadBar">
            <select
              aria-label="Conversaciones del documento"
              disabled={!!pending}
              value={current?.id || ""}
              onChange={(e) => {
                showPassage(false);
                switchThread(e.target.value);
              }}
            >
              <option value="">Nueva conversación</option>
              {threads.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {studio.passage && (
              <Btn
                className="passageSwitch"
                aria-pressed={readingPassage}
                onClick={() => showPassage(!readingPassage)}
              >
                {readingPassage ? "Consulta" : "Fragmento"}
              </Btn>
            )}
            <Btn
              label="Minimizar agente"
              onClick={() => {
                showPassage(false);
                expand(false);
              }}
            >
              <X />
            </Btn>
          </div>
        )}
        {readingPassage && (
          <div className="passageWorkspace">{studio?.passage}</div>
        )}
        {studio && expanded && fresh && !editing && !readingPassage && (
          <div className="documentPrompts">
            <h3>Agente de redacción</h3>
            {studio.passage}
            {!q && (
              <>
                <small>Consultar el documento completo</small>
                {[
                  "Resumen de este documento",
                  "Identifica las obligaciones de cada parte",
                  "Busca fechas y plazos",
                ].map((prompt) => (
                  <Btn
                    key={prompt}
                    className="outline"
                    onClick={() => {
                      write(prompt);
                      sessionStorage.setItem(draftKey, prompt);
                      area.current?.focus();
                    }}
                  >
                    {prompt}
                    <ArrowUpRight />
                  </Btn>
                ))}
              </>
            )}
          </div>
        )}
        {studio &&
        (editing || !expanded || fresh || readingPassage) ? null : fresh ? (
          !embedded ? (
            <div className="agentStart">
              <h2>{matter ? get(matter)?.name : "¿En qué trabajamos?"}</h2>
            </div>
          ) : (
            <div className="greet">
              <h2>
                {embedded
                  ? get(matter)?.name || "Agente"
                  : "Hola, " + p.name.split(" ")[0]}
              </h2>
              {!embedded && <p>¿Qué quieres resolver?</p>}
            </div>
          )
        ) : (
          <div className="messages" ref={scroller}>
            {[
              ...messages.map((msg, i) => ({
                msg,
                key: msg.key || "m" + i,
                i,
              })),
            ]
              .concat(
                live &&
                  !messages.some((m, i) => (m.key || "m" + i) === live.key)
                  ? [{ msg: undefined!, key: live.key, i: messages.length }]
                  : [],
              )
              .map(({ msg, key, i }) => {
                const here = live?.key === key ? live : undefined;
                const rerun = here?.turn.phase === "running";
                const shown = rerun || !msg ? here?.message : msg;
                const turn = here
                  ? {
                      ...here.turn,
                      // Once saved, the message holds what the person decided.
                      citations:
                        msg && !rerun
                          ? turnOf(msg).citations
                          : here.turn.citations,
                      proposals:
                        msg && !rerun
                          ? turnOf(msg).proposals
                          : here.turn.proposals,
                    }
                  : turnOf(msg!, legacyCitation(msg!, get(msg!.source)));
                const special =
                  shown &&
                  (shown.job ||
                    shown.tasks ||
                    shown.recall ||
                    shown.ui ||
                    shown.artifact);
                const last = i === messages.length - 1 && !!msg;
                const reading =
                  source?.message === i && panel[source.index]?.citation?.id;
                return (
                  <div key={key} className="stack turn">
                    <div className="question pre">{turn.question}</div>
                    <div className="answer">
                      <b className="start answerWho">
                        <Brand />
                        Galeeuz
                        {shown?.generated && (
                          <small>
                            {shown.source
                              ? "Respuesta generada · Verifica la cita"
                              : "Respuesta generada sin cita verificada"}
                          </small>
                        )}
                      </b>
                      {!special && shown?.scope && get(shown.scope) && (
                        <Btn
                          className="start trail"
                          onClick={() => inspect("case", shown.scope)}
                        >
                          {get(shown.scope)?.name}
                          <ChevronRight />
                        </Btn>
                      )}
                      <AgentTurn
                        turn={turn}
                        animate={!!here}
                        special={
                          special && shown ? (
                            <Response
                              msg={shown}
                              identity={
                                shown.key || "reply-" + chatId + "-" + i
                              }
                            />
                          ) : undefined
                        }
                        source={(c) => sourceView(shown!, c)}
                        reviewer={reviewer(msg)}
                        activeCitation={reading || undefined}
                        openSource={(n) => msg && openSource(msg, n)}
                        proposal={proposalView}
                        decide={(proposal, action) =>
                          decide(msg, action, proposal.proposalId)
                        }
                        decideAll={(action) => decide(msg, action)}
                        viewProposal={viewProposal}
                        choose={(label) => {
                          const matterId =
                            choices.current[
                              turn.ask?.choices?.indexOf(label) ?? -1
                            ];
                          if (matterId) ask(turn.question, matterId);
                        }}
                        actions={
                          msg &&
                          !msg.job &&
                          !msg.tasks &&
                          !msg.recall && (
                            <>
                              <IconAction
                                label="Copiar respuesta"
                                onClick={() => copy(msg.a)}
                              >
                                <Copy />
                              </IconAction>
                              {last && (
                                <IconAction
                                  label={
                                    msg.stopped
                                      ? "Reintentar"
                                      : "Regenerar respuesta"
                                  }
                                  disabled={!!pending}
                                  onClick={() =>
                                    ask(msg.q, msg.scope, true, msg)
                                  }
                                >
                                  <RefreshCw />
                                </IconAction>
                              )}
                              {!embedded &&
                                !studio &&
                                !msg.artifact &&
                                (msg.scope ?? matter) === matter && (
                                  <IconAction
                                    label={
                                      sheet
                                        ? "Añadir al borrador"
                                        : "Redactar en paralelo"
                                    }
                                    onClick={() => openSheet(msg)}
                                  >
                                    <PanelRight />
                                  </IconAction>
                                )}
                              {!sheet && !msg.artifact && (
                                <IconAction
                                  label="Crear borrador"
                                  onClick={() => {
                                    const d = row(
                                      "doc",
                                      "Borrador · " + msg.q.slice(0, 35),
                                      {
                                        matter: msg.scope ?? matter,
                                        text: msg.a,
                                      },
                                    );
                                    save(d, "Borrador creado");
                                    visit(d);
                                  }}
                                >
                                  <FilePenLine />
                                </IconAction>
                              )}
                            </>
                          )
                        }
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        )}
        <div className="composeArea" hidden={readingPassage}>
          {away && !fresh && (
            <button
              type="button"
              className="jumpEnd"
              onClick={() => jump(true)}
            >
              <ArrowDown aria-hidden="true" />
              Ir al final
            </button>
          )}
          {!editing && (!studio || expanded) && error && (
            <p role="alert">{error}</p>
          )}
          <div
            className="composer"
            data-dragging={dragging || undefined}
            onDragEnter={(e) => {
              if (
                editing ||
                pending ||
                !Array.from(e.dataTransfer.types).some(
                  (t) => t === "Files" || t === "doc",
                )
              )
                return;
              dragDepth.current++;
              drag(true);
            }}
            onDragLeave={() => {
              dragDepth.current = Math.max(0, dragDepth.current - 1);
              if (!dragDepth.current) drag(false);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={async (e) => {
              e.preventDefault();
              dragDepth.current = 0;
              drag(false);
              if (editing || pending) return;
              const id = e.dataTransfer.getData("doc");
              choose([
                ...new Set([
                  ...ids,
                  ...(id
                    ? [id]
                    : await importFiles(
                        Array.from(e.dataTransfer.files),
                        matter,
                      )),
                ]),
              ]);
            }}
          >
            {dragging && <DropOverlay />}
            {!pending && !embedded && !studio && (
              <div className="agentContext">
                {invalidScope && (
                  <div role="alert">
                    No se pudo recuperar el alcance del borrador. Revisa el
                    expediente y las fuentes.
                    <Btn onClick={() => confirmScope(false)}>
                      Confirmar alcance
                    </Btn>
                  </div>
                )}
                <div
                  className="scopeRow"
                  data-locked={scopeLocked || undefined}
                >
                  <label data-tip={scopeLocked ? scopeWhy : undefined}>
                    {scopeLocked && <Lock aria-hidden="true" />}
                    <span className="visually-hidden">
                      Alcance de la consulta
                    </span>
                    <select
                      value={matter}
                      aria-describedby={
                        scopeLocked ? slashId + "-lock" : undefined
                      }
                      disabled={scopeLocked}
                      onChange={(e) => {
                        setSourceQuery("");
                        if (missingMatter) choose([]);
                        setMatter(e.target.value);
                        clarify([]);
                        fail("");
                      }}
                    >
                      {missingMatter && (
                        <option disabled value={matter}>
                          Expediente no disponible
                        </option>
                      )}
                      <option value="">Sin expediente</option>
                      {list("case").map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.folio} · {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {matter && !missingMatter && (
                    <A to={"/cases/" + matter}>
                      Ver expediente <ArrowUpRight />
                    </A>
                  )}
                  {scopeLocked && (
                    <>
                      <span id={slashId + "-lock"} className="visually-hidden">
                        {scopeWhy}
                      </span>
                      <button
                        type="button"
                        className="scopeChange"
                        onClick={() =>
                          chatId || initial
                            ? go("/assistant/new/" + crypto.randomUUID())
                            : choose([])
                        }
                      >
                        {chatId || initial
                          ? "Nueva conversación para cambiar de expediente"
                          : "Quitar fuentes para cambiar de expediente"}
                      </button>
                    </>
                  )}
                </div>
                <details className="sourceShelf">
                  <summary>
                    {ids.length
                      ? ids.length === 1
                        ? "1 fuente seleccionada"
                        : ids.length + " fuentes seleccionadas"
                      : matter
                        ? "Fuentes del expediente"
                        : "Fuentes del despacho"}
                  </summary>
                  <p>
                    Sin selección, la consulta puede usar los documentos del
                    ámbito indicado.
                  </p>
                  {(all.length > 4 || sourceQuery) && (
                    <input
                      type="search"
                      aria-label="Filtrar fuentes"
                      placeholder="Nombre o folio"
                      value={sourceQuery}
                      onChange={(e) => setSourceQuery(e.target.value)}
                    />
                  )}
                  {matches.map((d) => (
                    <div key={d.id} className="sourceChoice">
                      <label>
                        <input
                          type="checkbox"
                          checked={ids.includes(d.id)}
                          onChange={(e) =>
                            choose(
                              e.target.checked
                                ? [...ids, d.id]
                                : ids.filter((i) => i !== d.id),
                            )
                          }
                        />
                        <span>
                          {d.name}
                          <small>
                            {get(d.matter)?.folio || "Sin expediente"}
                          </small>
                        </span>
                      </label>
                      <Btn
                        label={"Ver " + d.name}
                        onClick={() => inspect("doc", d.id)}
                      >
                        Ver
                      </Btn>
                    </div>
                  ))}
                  {!matches.length && (
                    <p>
                      {sourceQuery
                        ? "No hay coincidencias."
                        : "No hay documentos disponibles."}
                    </p>
                  )}
                </details>
              </div>
            )}
            {studio && !editing && !expanded && <Brand />}
            {revision?.header}
            {!editing && (!studio || expanded) && selected.length > 0 && (
              <Attachments
                files={selected}
                disabled={!!pending}
                remove={(id) => choose(ids.filter((x) => x !== id))}
              />
            )}
            {!revision && slashOpen && (
              <SlashMenu
                id={slashId}
                items={slashItems}
                active={slashActive}
                choose={(item) => item.run()}
              />
            )}
            <textarea
              readOnly={revision ? revision.busy : !!pending}
              ref={area}
              rows={revision?.reviewing ? 3 : studio ? 1 : 2}
              placeholder={
                revision?.placeholder ||
                (studio
                  ? "Pregunta al agente…"
                  : embedded
                    ? "¿Qué necesitas?"
                    : "Escribe una consulta o adjunta un documento…")
              }
              aria-label={
                revision
                  ? revision.reviewing
                    ? "Propuesta"
                    : "Instrucción de redacción"
                  : "Consulta"
              }
              onFocus={() => {
                if (studio && !editing) expand(true);
              }}
              value={revision?.value ?? q}
              role={!revision && slashOpen ? "combobox" : undefined}
              aria-expanded={!revision && slashOpen ? true : undefined}
              aria-controls={!revision && slashOpen ? slashId : undefined}
              aria-activedescendant={
                !revision && slashOpen ? slashId + "-" + slashActive : undefined
              }
              onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
              onChange={(e) => {
                if (revision) return revision.change(e.target.value);
                clarify([]);
                fail("");
                write(e.target.value);
                setCaret(e.target.selectionStart);
                pickSlash(0);
                closeSlash(-1);
                sessionStorage.setItem(draftKey, e.target.value);
              }}
              onKeyDown={(e) => {
                // Safari reports 229 for the Enter that confirms an IME phrase.
                const composing =
                  e.nativeEvent.isComposing || e.keyCode === 229;
                if (!revision && slashOpen && !composing) {
                  const step =
                    e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
                  if (step) {
                    e.preventDefault();
                    pickSlash(
                      (slashActive + step + slashItems.length) %
                        slashItems.length,
                    );
                    return;
                  }
                  if (e.key === "Enter" || e.key === "Tab") {
                    e.preventDefault();
                    slashItems[slashActive].run();
                    return;
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    closeSlash(slash!.from);
                    return;
                  }
                }
                if (
                  e.key === "Enter" &&
                  (!revision?.reviewing || e.ctrlKey || e.metaKey) &&
                  !e.shiftKey &&
                  !composing
                ) {
                  e.preventDefault();
                  if (revision) {
                    if (!revision.reviewing) void revision.propose();
                  } else ask(q);
                }
              }}
            />
            {revision ? (
              revision.footer
            ) : studio && !expanded ? (
              <Btn
                label="Abrir agente"
                className="openStudioAgent"
                onClick={() => area.current?.focus()}
              >
                <ChevronUp />
              </Btn>
            ) : (
              <div className="between">
                <div className="flex">
                  {studio?.begin && (
                    <Btn
                      className="outline"
                      aria-keyshortcuts="Control+j Meta+j"
                      onClick={studio.begin}
                    >
                      Editar texto
                    </Btn>
                  )}
                  <Btn
                    label="Adjuntar documentos"
                    disabled={!!pending}
                    onClick={() => show("Documentos")}
                  >
                    <Paperclip />
                  </Btn>
                  <Controls
                    busy={!!pending}
                    matter={matter}
                    ids={ids}
                    goal={q}
                    insert={(v) => {
                      const next = q ? q + "\n" + v : v;
                      write(next);
                      sessionStorage.setItem(draftKey, next);
                      area.current?.focus();
                    }}
                    skill={applyTool}
                    attach={(v) => choose([...new Set([...ids, ...v])])}
                  />{" "}
                </div>
                <div className="flex">
                  <Btn
                    label={pending ? "Detener" : "Enviar"}
                    className="send primary"
                    disabled={!pending && (!q.trim() || invalidScope)}
                    onClick={() => {
                      // Stopping keeps what was written; with nothing yet, the question returns to the field.
                      if (pending) timer.current?.abort();
                      else ask(q);
                    }}
                  >
                    {pending ? <Square /> : <ArrowUp />}
                  </Btn>
                </div>
              </div>
            )}
          </div>
        </div>
        {fresh && !embedded && !studio && !q && (
          <div className="agentIntents">
            {intents.map(({ label, lead }) => (
              <Btn
                key={label}
                onClick={() => {
                  write(lead);
                  sessionStorage.setItem(draftKey, lead);
                  area.current?.focus();
                }}
              >
                {label}
              </Btn>
            ))}
          </div>
        )}
      </div>
      {writing && (
        <section
          className="agentSheet"
          style={{ flexBasis: sheetWidth + "%" }}
          aria-label="Redacción en paralelo"
        >
          <div className="between">
            <strong>Borrador de trabajo</strong>
            <Btn
              onClick={() => {
                updateSheet({ open: false });
                requestAnimationFrame(() => area.current?.focus());
              }}
            >
              Volver al chat
            </Btn>
          </div>
          <div className="between">
            <small>{caseItem?.name || "Sin expediente"} · Sin guardar</small>
            <input
              type="range"
              className="sheetWidth"
              aria-label="Ancho del borrador"
              aria-valuetext={sheetWidth + " %"}
              min="38"
              max="62"
              value={sheetWidth}
              onChange={(e) => resizeSheet(Number(e.target.value))}
            />
          </div>
          <input
            aria-label="Título del borrador"
            placeholder="Título"
            value={sheet.title}
            onChange={(e) => updateSheet({ title: e.target.value })}
          />
          {excerpts.length > 0 && (
            <details className="sheetQuotes">
              <summary>Insertar cita del documento</summary>
              {[...new Set(excerpts)].map((citation) => (
                <Btn
                  key={citation}
                  onClick={() => {
                    const el = sheetArea.current;
                    if (!el) return;
                    const start = el.selectionStart,
                      end = el.selectionEnd;
                    const insert = (start ? "\n\n" : "") + citation;
                    updateSheet({
                      text:
                        sheet.text.slice(0, start) +
                        insert +
                        sheet.text.slice(end),
                    });
                    requestAnimationFrame(() => {
                      el.focus();
                      el.setSelectionRange(
                        start + insert.length,
                        start + insert.length,
                      );
                    });
                  }}
                >
                  {citation}
                </Btn>
              ))}
            </details>
          )}
          <textarea
            ref={sheetArea}
            aria-label="Texto del borrador"
            value={sheet.text}
            onChange={(e) => updateSheet({ text: e.target.value })}
          />
          <div className="between">
            <small>{sheet.text.match(/\S+/g)?.length || 0} palabras</small>
            <Btn
              className="primary"
              disabled={!sheet.text.trim() || !sheet.title.trim()}
              onClick={() => {
                const d = row("doc", sheet.title.trim(), {
                  matter,
                  text: sheet.text,
                });
                save(d, "Borrador creado");
                sessionStorage.removeItem("sheet:" + sheetKey);
                visit(d);
              }}
            >
              Guardar y abrir en Estudio
            </Btn>
          </div>
        </section>
      )}
      {!writing && !embedded && !studio && matter && (
        <aside className="agentRail" aria-label="Contexto del expediente">
          <div className="railHead">
            <span>Expediente</span>
            <A to={"/cases/" + matter}>
              Abrir <ArrowUpRight />
            </A>
          </div>
          <h3>{caseItem?.name}</h3>
          <p className="railMeta">
            {[caseItem?.folio, caseItem?.status].filter(Boolean).join(" · ")}
          </p>
          <dl className="railFacts">
            {client && (
              <div>
                <dt>Cliente</dt>
                <dd>{client.name}</dd>
              </div>
            )}
            {caseItem?.owner && (
              <div>
                <dt>Responsable</dt>
                <dd>{caseItem.owner}</dd>
              </div>
            )}
            {nextTask && (
              <div>
                <dt>Próximo compromiso</dt>
                <dd>
                  {nextTask.name}
                  {nextTask.date ? " · " + dateLabel(nextTask.date) : ""}
                </dd>
              </div>
            )}
          </dl>
          <div className="railSection">
            <b>{ids.length ? "Fuentes elegidas" : "Documentos del asunto"}</b>
            {all
              .filter(
                (file) =>
                  file.matter === matter &&
                  (!ids.length || ids.includes(file.id)),
              )
              .map((file) => (
                <Btn
                  key={file.id}
                  className="railDoc"
                  onClick={() => inspect("doc", file.id)}
                >
                  <span>
                    {file.name}
                    <small>Ver documento</small>
                  </span>
                </Btn>
              ))}
            {!all.some(
              (file) =>
                file.matter === matter &&
                (!ids.length || ids.includes(file.id)),
            ) && <p className="railMeta">Sin documentos disponibles.</p>}
          </div>
        </aside>
      )}

      {pick && (
        <Modal title={pick} exit={() => show("")}>
          <Multi items={all} selected={ids} set={choose} />
          <label>
            Subir archivos
            <input
              type="file"
              multiple
              onChange={async (e) => {
                const added = await importFiles(
                  Array.from(e.target.files || []),
                  matter,
                );
                choose([...ids, ...added]);
                if (added.length) show("");
              }}
            />
          </label>
          <Btn className="primary" onClick={() => show("")}>
            Listo · {ids.length}
          </Btn>
        </Modal>
      )}
      {source && panel.length > 0 && (
        <SourceReader
          sources={panel}
          index={source.index}
          go={(index) => view({ ...source, index })}
          close={() => view(undefined)}
          openDocument={(id) => go("/studio/" + id)}
          notify={toast}
          reviewer={read ? reviewer(read) : undefined}
        />
      )}
    </div>
  );
}

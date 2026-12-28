import { jobs, noteChanges, notes } from "./agent-records";
import { memberOf } from "./member";
import { useAgentService } from "./service";
import {
  context,
  objective,
  parseSchedule,
  proposeEdits,
  visualize,
} from "./planner";
import { persist, Response } from "./actions";
import {
  atShort,
  GraceCard,
  PausedActions,
  ReadOnlyActions,
  UsageWarning,
  useUsage,
} from "../usage";
import { requestVendor } from "../firm/request-vendor";
import { AgentPage, useConfirmations, type DraftView } from "./agent-page";
import { Composer, turnFrom, withStored } from "../agent";
import { Button } from "@/shared/ui";
import { useMedia } from "./media";
import { infer, report } from "./engine";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Copy,
  RefreshCw,
  History,
  SquarePen,
  FilePlus2,
  Download,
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
import {
  legacyCitation,
  passageFound,
  verifyQuote,
  versionOf,
} from "./citations";
import { applyEdit, contextOf } from "./edits";
import { useStickToBottom } from "./stick";
import { AgentTurn, type ProposalView } from "./agent-view";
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
import { Attachments } from "./agent-composer";
import { askedScope } from "./commands";
import {
  toast,
  trackGoal,
  isCurrent,
  useApp,
  go,
  save,
  find,
  refreshed,
  saveTogether,
  update,
  visit,
  drop,
  copy,
  download,
  saveConversation,
} from "./store";
import { stopRun } from "../agent/rules";
import { useQueuedUploads } from "./uploads";
import {
  day,
  row,
  fold,
  lines,
  dateLabel,
  type EntityOf,
  type Item,
  type ItemOf,
  type Message,
  mayWrite,
  seesInternal,
} from "./model";
import { Btn, Header } from "./ui";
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
    .sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"))[0];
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
  const { current, id, page, tab, get } = useApp();
  const chat = current?.kind === "chat" ? current : undefined;
  const context = current?.kind === "case" ? current.id : chat?.matter;
  const tool = get(tab);
  const draftId = id === "new" && tab ? "new-" + tab : undefined;
  const asked = draftId && !chat ? askedScope(draftId) : undefined;
  const phone = useMedia("(max-width: 768px)");
  // A phone names the section: history sits at the left of it, in the shell.
  return (
    <>
      <Header title={(!phone && chat?.name) || "Agente"}>
        {!phone && (
          <>
            <Button
              variant="ghost"
              icon={History}
              onClick={() => go("/assistant/all")}
            >
              Conversaciones
            </Button>
            {(chat || tool) && (
              <Button
                variant="ghost"
                icon={SquarePen}
                aria-label="Nueva conversación"
                onClick={() => go("/assistant/new/" + crypto.randomUUID())}
              >
                Nueva
              </Button>
            )}
          </>
        )}
      </Header>
      <Chat
        key={page + id + tab}
        draftId={draftId}
        initial={context ?? (asked?.matter || undefined)}
        initialIds={asked?.ids.filter((i) => get(i)?.kind === "doc")}
        chat={chat}
        prompt={tool?.text}
      />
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
  quoted,
  initialIds,
  studio,
}: {
  initial?: string;
  chat?: EntityOf<"chat">;
  prompt?: string;
  document?: EntityOf<"doc">;
  onQuote?: (q: string) => void;
  /** Words picked in the document, to open the question with. */
  quoted?: { text: string };
  draftId?: string;
  initialIds?: string[];
  /** Beside the editor: the document is the whole scope. */
  studio?: boolean;
}) {
  const { list, get, p, db } = useApp();
  const me = memberOf(db);
  /** False when this profile cannot write. */
  const keepNotes = (scope: string, texts: string[]) => {
    const { put, remove } = noteChanges(db.items, me, scope, texts);
    if (!drop(remove)) return false;
    return (
      !put.length ||
      !!saveTogether(
        put.map((item) => ({ item: item as Item, event: "" })),
        true,
      )
    );
  };
  const phone = useMedia("(max-width: 768px)");
  const managed = useAgentService();
  const embedded = !!onQuote;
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
    [chatId, identify] = useState(chat?.id);
  // Matters behind the question the agent is asking, in the order of its choices.
  const [choices, offer] = useState<string[]>([]);
  const pending = live?.turn.phase === "running" ? live : undefined;
  const { ref: scroller, away, jump } = useStickToBottom();
  function clarify(ids: string[]) {
    offer(ids);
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
  const selected = all.filter((d) => ids.includes(d.id));
  const timer = useRef<AbortController | null>(null);
  const [error, fail] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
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
    /** The chat the backend answers on; without one the turn is local. */
    thread?: string,
  ) {
    timer.current = controller;
    let turn = newTurn(question);
    const events = thread
      ? remoteTurn(httpTurns(apiBase), thread, question, ids, controller.signal)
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
    // A backend may take a while to say its first word: the turn shows, and
    // can be stopped, from the start.
    if (thread && mounted.current) setLive({ key, turn });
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
    // A limit holds new work back; reading what exists never does.
    if (!question.trim() || pending || invalidScope || usage.paused) return;
    if (rememberScope && missingMatter) {
      fail("El expediente ya no está disponible. Elige otro alcance.");
      return;
    }
    // Asking is reading: a Lector asks, an outsider does not.
    if (!seesInternal(p)) {
      fail("Tu perfil es de solo lectura.");
      return;
    }
    const writes = mayWrite(p);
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
          offer(inferred.choices);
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
    const remembered = notes(db.items, me, scope);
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
    const plan = jobs(db.items, me);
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
    // Memory, scheduled work and reports change the workspace.
    if (
      !writes &&
      (remember || schedule || operation || goal || key.startsWith("olvida "))
    ) {
      fail(
        "Tu perfil es de solo lectura: puedes preguntar, no crear ni guardar.",
      );
      return;
    }
    const edits =
      !writes || learned || remember || schedule || operation || goal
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
        if (
          !keepNotes(
            scope,
            remembered.filter((n) => n !== matches[0]),
          )
        )
          return;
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
        if (
          !persist(plan.map((j) => (j.id === last.id ? { ...j, ...patch } : j)))
        )
          return;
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
        if (!existing && !persist([j, ...plan])) return;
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
        if (!keepNotes(scope, [...new Set([...remembered, remember[1]!])]))
          return;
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
    // The server answers and keeps the exchange on the chat, so it exists first.
    if (apiBase) {
      if (
        item !== current &&
        saveConversation(item as ItemOf<"chat">) === undefined
      )
        return;
      await refreshed();
      if (!find(item.id)) return;
      identify(item.id);
      write("");
    }
    const turn = await play(
      replyKey,
      controller,
      question,
      holder,
      work,
      apiBase ? item.id : undefined,
    );
    if (mounted.current && timer.current === controller) {
      if (turn.phase === "error" || (turn.phase === "stopped" && !turn.text))
        setLive(undefined);
    }
    if (turn.phase === "error") {
      // A refusal already told the user why; a failure keeps the question.
      if (apiBase) write((now) => now || question);
      if (turn.error)
        if (mounted.current)
          fail(
            turn.error.message +
              " Conservamos tu consulta. Inténtalo de nuevo.",
          );
        else toast("Objetivo interrumpido. Inténtalo de nuevo.");
      return;
    }
    if (apiBase) {
      // An open question stays on screen until it is answered.
      if (turn.phase === "awaiting_input") return;
      await refreshed();
      if (!mounted.current) return;
      setLive(undefined);
      if (studio) setDraftKey("draft:" + item.id);
      if (!embedded && item !== current) visit(item);
      return;
    }
    const produced = holder.message;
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
    const answered: ItemOf<"chat"> = {
      ...(item as ItemOf<"chat">),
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
    };
    saveConversation(answered, "Consulta guardada");
    if (!mounted.current) return;
    identify(item.id);
    if (studio) setDraftKey("draft:" + item.id);
    if (!embedded && item !== current) visit(item);
  }
  const citationsOf = (m: Message) =>
    m.citations ??
    (m.events ? turnFrom(m).citations : legacyCitation(m, get(m.source)));
  const docOf = (c: StoredCitation) =>
    c.source.type === "document" ? c.source.docId : "";
  /**
   * The text kept of the cited version, apart from the quote itself; `stale`
   * when only a newer version is left to read.
   */
  function textOf(
    m: Message,
    c: StoredCitation,
  ): { text?: string; stale?: boolean } {
    if (c.source.type === "authority") return { text: c.text };
    const kept =
      c.text ?? (m.source === c.source.docId ? m.sourceText : undefined);
    if (kept !== undefined) return { text: kept };
    const doc = get(c.source.docId);
    return doc ? versionOf(doc, c.source.version) : {};
  }
  function sourceView(m: Message, c: StoredCitation): SourceView {
    const kept = textOf(m, c);
    const found = passageFound(c, kept);
    if (c.source.type === "authority")
      return {
        name: c.source.title,
        label: 1,
        // Shown when nothing else was kept; it never counts as finding it.
        text: kept.text ?? c.quote ?? "",
        found,
      };
    const doc = get(c.source.docId);
    const text = kept.text ?? "";
    if (!doc)
      return { name: "Documento no disponible", label: 1, text, found: false };
    const exact = m.source === c.source.docId && m.revision !== undefined;
    return {
      name: doc.name,
      // Beside the editor a source is a row naming the whole document.
      row: studio ? (doc.title ?? doc.name) : undefined,
      label: exact ? m.revision! + 1 : versionOf(doc, c.source.version).label,
      text,
      found,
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
      found: view.found!,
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
    if (!mayWrite(p)) return who;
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
      canApply: doc?.kind === "doc" && !doc.trash && mayWrite(p),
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
  const paged = !embedded && !studio;
  const confirmations = useConfirmations(current);
  const usage = useUsage();
  const queuedUploads = useQueuedUploads();
  /** A stored turn keeps what a person decided on its citations. */
  function turnAt(m: Message): Turn {
    if (!m.events) return turnOf(m, legacyCitation(m, get(m.source)));
    return withStored(turnFrom(m), m.citations);
  }
  const thread = [
    ...messages.map((msg, i) => ({
      msg,
      key: msg.key || "m" + i,
      i,
    })),
  ]
    .concat(
      live && !messages.some((m, i) => (m.key || "m" + i) === live.key)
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
              msg && !rerun ? turnAt(msg).citations : here.turn.citations,
            proposals:
              msg && !rerun ? turnAt(msg).proposals : here.turn.proposals,
          }
        : turnAt(msg!);
      const special =
        shown &&
        (shown.job ||
          shown.tasks ||
          shown.recall ||
          shown.ui ||
          shown.artifact);
      const reading =
        source?.message === i && panel[source.index]?.citation?.id;
      return (
        <div key={key} className="stack turn">
          <div className={paged ? "agUser pre" : "question pre"}>
            {turn.question}
          </div>
          <div className="answer">
            <AgentTurn
              turn={turn}
              animate={!!here}
              special={
                special && shown ? (
                  <Response
                    msg={shown}
                    identity={shown.key || "reply-" + chatId + "-" + i}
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
              {...confirmations.handlers(msg)}
              onCoverage={(action, jurisdiction) => {
                if (action === "request")
                  void requestVendor(
                    "coverage",
                    "Pedir a Galeeuz cobertura para " + jurisdiction,
                    jurisdiction,
                  );
                else {
                  toast("Sigue solo con los documentos del expediente.");
                  area.current?.focus();
                }
              }}
              onAnswer={(choice) => {
                if (!choice) return;
                const matterId =
                  choices[turn.ask?.choices?.indexOf(choice) ?? -1];
                // Runs on submit, never while rendering; the rule cannot see it.
                // eslint-disable-next-line react-hooks/refs
                void ask(matterId ? turn.question : choice, matterId);
              }}
              onRetry={msg ? () => ask(msg.q, msg.scope, true, msg) : undefined}
              blocked={
                usage.paused &&
                i === messages.length - 1 && (
                  <PausedActions reason={usage.paused} runId={current?.id} />
                )
              }
              queued={i === messages.length - 1 ? queuedUploads : 0}
              pausedTitle={
                usage.paused === "weekly_limit" && usage.data
                  ? `Alcanzaron el límite semanal. Se restablece ${atShort(usage.data.week.resetsAt)}.`
                  : undefined
              }
              actions={
                !studio &&
                msg &&
                !msg.job &&
                !msg.tasks &&
                !msg.recall &&
                turn.text &&
                !turn.confirmation &&
                turn.phase !== "awaiting_input" &&
                !turn.coverage &&
                !turn.draft && (
                  <>
                    <Button
                      variant="ghost"
                      icon={Copy}
                      onClick={() => copy(turn.text)}
                    >
                      {turn.phase === "complete"
                        ? "Copiar"
                        : "Copiar texto parcial"}
                    </Button>
                    {msg.stopped &&
                      mayWrite(p) &&
                      i === messages.length - 1 && (
                        <Button
                          variant="ghost"
                          icon={RefreshCw}
                          disabled={!!pending}
                          onClick={() => ask(msg.q, msg.scope, true, msg)}
                        >
                          Reintentar
                        </Button>
                      )}
                    {turn.phase === "complete" &&
                      mayWrite(p) &&
                      !msg.artifact && (
                        <Button
                          variant="ghost"
                          icon={FilePlus2}
                          onClick={() => createDraft(msg, turn)}
                        >
                          Crear documento
                        </Button>
                      )}
                    {turn.phase === "complete" && (
                      <Button
                        variant="ghost"
                        icon={Download}
                        onClick={() =>
                          download(msg.q.slice(0, 40) + ".txt", turn.text)
                        }
                      >
                        Exportar
                      </Button>
                    )}
                  </>
                )
              }
            />
          </div>
        </div>
      );
    });
  const latest = messages.at(-1);
  const state = live?.turn ?? (latest && turnAt(latest));
  const running = !!pending || state?.phase === "running";
  const placeholder =
    state?.phase === "awaiting_confirmation"
      ? state.confirmation?.authority === "request"
        ? "Pide un cambio antes de enviar"
        : "Pide un cambio antes de confirmar"
      : state?.phase === "awaiting_approval"
        ? "Añade una nota para " +
          (state.confirmation?.approval?.approver.split(" ")[0] ??
            "quien aprueba") +
          " o pide otra cosa"
        : state?.phase === "awaiting_input"
          ? "O responde con tus palabras…"
          : running
            ? state?.draft
              ? "Añade una indicación mientras redacta…"
              : undefined
            : studio
              ? "Pregunta o pide un cambio"
              : messages.length || live
                ? phone
                  ? undefined
                  : "Responde o pide un cambio"
                : undefined;
  // Beside the editor the document is the scope; naming it twice says nothing.
  const onlyThis = studio && ids.length === 1 && ids[0] === document?.id;
  const [opened2, openDraft] = useState<DraftView>();
  const [closedDraft, closeDraft] = useState(false);
  const writing = state?.draft;
  const draft = opened2
    ? {
        ...opened2,
        version: "v1 · borrador",
        paragraphs: opened2.text.split("\n").filter(Boolean),
      }
    : writing && !closedDraft
      ? {
          docId: writing.docId,
          title: writing.title,
          version: writing.version,
          paragraphs: writing.paragraphs,
          pending: writing.pending,
          writing: running,
          text: writing.paragraphs.join("\n\n"),
        }
      : undefined;
  function createDraft(m: Message, turn: Turn) {
    const doc = row("doc", "Borrador · " + m.q.slice(0, 35), {
      matter: m.scope ?? matter,
      text: turn.text,
    });
    save(doc, "Borrador creado");
    openDraft({ docId: doc.id, title: doc.name, text: turn.text });
  }
  function edit(value: string) {
    clarify([]);
    fail("");
    write(value);
    sessionStorage.setItem(draftKey, value);
  }
  async function attach(files: File[]) {
    if (pending) return;
    choose([...new Set([...ids, ...(await importFiles(files, matter))])]);
  }
  const taken = useRef(quoted);
  useEffect(() => {
    if (!quoted || taken.current === quoted) return;
    taken.current = quoted;
    // Plain text in a textarea: nothing picked is ever read as markup.
    write((now) => "«" + quoted.text + "»\n\n" + now);
    requestAnimationFrame(() => {
      const box = area.current;
      box?.focus();
      box?.setSelectionRange(box.value.length, box.value.length);
    });
  }, [quoted]);
  const composer = (
    <>
      {error && <p role="alert">{error}</p>}
      {!mayWrite(p) && (
        <p className="agNote">
          {seesInternal(p)
            ? "Solo lectura: puedes preguntar, no editar ni enviar."
            : "Tu perfil es de solo lectura."}
        </p>
      )}
      {invalidScope && (
        <div role="alert">
          No se pudo recuperar el alcance del borrador. Revisa el expediente y
          las fuentes.
          <Btn onClick={() => confirmScope(false)}>Confirmar alcance</Btn>
        </div>
      )}
      <GraceCard />
      <Composer
        value={q}
        onChange={edit}
        onSend={() => ask(q)}
        onStop={() => {
          if (timer.current && !timer.current.signal.aborted)
            timer.current.abort();
          // A stored turn still marked as working has nothing to abort.
          else if (current)
            update(current.id, { messages: stopRun(current.messages ?? []) });
        }}
        running={running && seesInternal(p)}
        locked={!studio && scopeLocked}
        sourceLabel={onlyThis ? "Este documento" : undefined}
        disabled={invalidScope || !seesInternal(p) || !!usage.paused}
        placeholder={
          usage.paused === "agent_read_only"
            ? "Puedes leer conversaciones anteriores; las peticiones nuevas esperan el pago"
            : usage.paused
              ? "Escribe tu indicación; podrás enviarla cuando haya uso"
              : placeholder
        }
        matters={list("case")
          .filter((m) =>
            studio ? m.id === matter : !m.archived || m.id === matter,
          )
          .map((m) => ({
            id: m.id,
            name: studio ? (m.short ?? m.name) : m.name,
            short: m.short,
          }))}
        matter={matter}
        onMatter={
          studio
            ? undefined
            : (id) => {
                if (missingMatter) choose([]);
                setMatter(id);
                clarify([]);
                fail("");
              }
        }
        docs={all}
        ids={ids}
        onIds={choose}
        count={matter ? all.length : 0}
        onFiles={mayWrite(p) ? (files) => void attach(files) : undefined}
        phone={phone}
        textareaRef={area}
      >
        {!current && !onlyThis && selected.length > 0 && (
          <Attachments
            files={selected}
            disabled={!!pending}
            remove={(id) => choose(ids.filter((x) => x !== id))}
          />
        )}
      </Composer>
      <UsageWarning />
      <ReadOnlyActions />
    </>
  );
  if (paged)
    return (
      <>
        <AgentPage
          fresh={!messages.length && !live}
          scroller={scroller}
          thread={thread}
          confirmations={confirmations}
          draft={draft}
          closeDraft={() => {
            openDraft(undefined);
            closeDraft(true);
          }}
          onExample={(text) => {
            edit(text);
            area.current?.focus();
          }}
          above={
            away && messages.length > 0 ? (
              <button
                type="button"
                className="jumpEnd"
                onClick={() => jump(true)}
              >
                <ArrowDown aria-hidden="true" />
                Ir al final
              </button>
            ) : undefined
          }
          composer={composer}
        />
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
      </>
    );
  return (
    <div className="ed-chat" role="region" aria-label="Agente del documento">
      <div className="agThread" ref={scroller}>
        {thread}
      </div>
      <div className="agDock">
        {away && messages.length > 0 && (
          <button type="button" className="jumpEnd" onClick={() => jump(true)}>
            <ArrowDown aria-hidden="true" />
            Ir al final
          </button>
        )}
        {composer}
      </div>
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

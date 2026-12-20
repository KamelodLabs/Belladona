import { Controls, notes, Orb } from "./agent";
import { infer, report } from "./engine";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Paperclip,
  Plus,
  Copy,
  FilePenLine,
  RotateCcw,
  Square,
  BookOpen,
  Clock3,
  Scissors,
  X,
} from "lucide-react";
import {
  toast,
  trackGoal,
  inspect,
  useApp,
  go,
  save,
  visit,
  prefs,
  copy,
} from "./store";
import { row, fold, lines, dateLabel, type Item, type Message } from "./model";
import { A, Btn, Header, Modal, Multi, Picker } from "./ui";
import { importFiles } from "./files";
export function Brand() {
  return (
    <svg className="emblem" viewBox="0 0 44 44" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.6">
        {[0, 45, 90, 135].map((a) => (
          <ellipse
            key={a}
            rx="7.3"
            ry="19"
            cx="22"
            cy="22"
            transform={"rotate(" + a + " 22 22)"}
          />
        ))}
      </g>
    </svg>
  );
}
export function answer(
  q: string,
  docs: Item[],
  tasks: Item[],
  matter?: Item,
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
            : "Según el texto seleccionado,\n\n" + l;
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
  initial,
  chat,
  prompt = "",
  document,
  selection = "",
  onQuote,
  onSuggest,
  inline = false,
  initialIds,
  secondary,
}: {
  initial?: string;
  chat?: Item;
  prompt?: string;
  document?: Item;
  selection?: string;
  onQuote?: (q: string) => void;
  onSuggest?: (t: string) => void;
  inline?: boolean;
  initialIds?: string[];
  secondary?: boolean;
}) {
  const { list, get, p } = useApp();
  const embedded = inline || !!onQuote;
  const [draftKey] = useState(
    "draft:" +
      (chat?.id ||
        document?.id ||
        initialIds?.join("-") ||
        initial ||
        "general") +
      (secondary ? "2" : ""),
  );
  const [matter, setMatter] = useState(initial || ""),
    [ids, choose] = useState(
      chat?.ids || initialIds || (document ? [document.id] : []),
    ),
    [q, write] = useState(
      () => prompt || sessionStorage.getItem(draftKey) || "",
    ),
    [pick, show] = useState(""),
    [pending, wait] = useState<Message>(),
    [source, view] = useState<Message>(),
    [chatId, identify] = useState(chat?.id),
    [model, modelSet] = useState("Consulta");
  const current = get(chatId),
    messages = current?.messages || [];
  const all = list("doc").filter((d) => !matter || d.matter === matter);
  const selected = all.filter((d) => ids.includes(d.id));
  const timer = useRef<AbortController | null>(null);
  const [error, fail] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const mounted = useRef(true),
    background = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (!background.current) timer.current?.abort();
    };
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [pending, messages.length]);
  const fresh = !messages.length && !pending;
  async function ask(question: string, scope = matter) {
    if (!question.trim() || pending) return;
    if (p.role === "Lector") {
      fail("Tu perfil es de solo lectura.");
      return;
    }
    fail("");
    const key = fold(question);
    const remembered = notes(p, scope);
    const docs = ids.length
      ? selected
      : all.filter((d) => d.type !== "agent-report");
    const tasks = list("task").filter((t) =>
      scope ? t.matter === scope : !ids.length,
    );
    const controller = new AbortController();
    timer.current = controller;
    const item =
      current ||
      row("chat", question.slice(0, 52), {
        matter: scope,
        ids,
        parent: document?.id,
      });
    let message: Message;
    const remember = question.trim().match(/^recuerda(?: que)?[,: ]+(.+)/i);
    const goal =
      model === "Objetivo" ||
      /^(?:prepara|genera|crea|elabora|entrega|haz).*?(informe|resumen|reporte|borrador)/.test(
        key,
      );
    if (remember) {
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
    } else if (p.ollama) {
      if (
        !scope &&
        !ids.length &&
        !window.confirm(
          "¿Permitir al modelo local consultar los documentos y la agenda de todo el despacho para este objetivo?",
        )
      )
        return;
      const status = (a: string) => wait({ q: question, a });
      background.current = goal;
      const release = goal ? trackGoal(question, controller) : undefined;
      status("Analizando el objetivo");
      try {
        message = await infer(
          p.ollama,
          question,
          docs,
          tasks,
          [...remembered, p.instructions || ""],
          messages,
          controller.signal,
          status,
        );
      } catch (e) {
        if (controller.signal.aborted && mounted.current) wait(undefined);
        if (!controller.signal.aborted) {
          wait(undefined);
          if (mounted.current)
            fail("No se pudo completar el objetivo. " + String(e));
          else toast("Objetivo interrumpido. Comprueba el modelo local.");
        }
        return;
      } finally {
        release?.();
        background.current = false;
      }
      if (controller.signal.aborted) {
        if (mounted.current) wait(undefined);
        return;
      }
      if (mounted.current) wait(undefined);
    } else if (goal || /agenda|pendientes|vencimientos/.test(key)) {
      message = {
        q: question,
        a: report(question, docs, tasks, remembered),
        steps: [
          "Leer " + docs.length + " documentos",
          "Comprobar agenda",
          "Preparar informe",
        ],
      };
    } else {
      message = answer(question, docs, tasks, get(scope));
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
    if (goal && !remember && !/que recuerdas|mis notas|mi memoria/.test(key)) {
      const doc = row("doc", "Informe · " + question.slice(0, 58), {
        matter: scope,
        text: message.a,
        type: "agent-report",
      });
      save(doc, "Informe preparado", mounted.current);
      message.artifact = doc.id;
    }
    if (selection && question.includes(selection)) {
      message.quote = selection;
      message.source = document?.id;
      message.a =
        "Propuesta de redacción\n\n" +
        selection
          .replace(/\s+/g, " ")
          .replace(/deberá de/gi, "deberá")
          .replace(/por medio del presente/gi, "por este escrito") +
        "\n\nValida esta propuesta antes de incorporarla.";
    }
    if (mounted.current || sessionStorage.getItem(draftKey) === question)
      sessionStorage.removeItem(draftKey);
    write("");
    save(
      {
        ...item,
        messages: [...messages, message],
        matter: scope,
        ids,
        tag: secondary ? "Secundario" : model,
      },
      "Consulta guardada",
      true,
    );
    if (!mounted.current) return;
    identify(item.id);
    if (!embedded && !current) visit(item);
  }
  function applyTool(d: Item) {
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
    const next = [d.text || d.name, q].filter(Boolean).join("\n\n");
    write(next);
    sessionStorage.setItem(draftKey, next);
    area.current?.focus();
  }
  const cited = get(source?.source);
  const quote = source?.quote || "";
  const citedText =
    source?.sourceText ||
    (source?.revision !== undefined &&
    source.revision !== (cited?.versions?.length || 0)
      ? cited?.versions?.[source.revision]?.text
      : cited?.text) ||
    "";
  const at = citedText.indexOf(quote);
  return (
    <div className={"chatwrap " + (embedded ? "embedded" : "")}>
      <div className={"conversation " + (fresh ? "fresh" : "")}>
        {fresh ? (
          <div className="greet">
            <Orb />
            <h2>
              {embedded
                ? get(matter)?.name || "Agente"
                : "Hola, " + p.name.split(" ")[0]}
            </h2>
            {!embedded && <p>¿Qué quieres resolver?</p>}
          </div>
        ) : (
          <div className="messages">
            {[...messages, ...(pending ? [pending] : [])].map((msg, i) => (
              <div key={i} className="stack">
                <div className="question pre">{msg.q}</div>
                <b className="start">
                  <Brand />
                  Galeeuz
                </b>
                {msg === pending ? (
                  <div role="status" className="working">
                    <Orb />
                    {msg.a}
                  </div>
                ) : (
                  <div className="pre">{msg.a}</div>
                )}
                {msg.steps?.length ? (
                  <details>
                    <summary>Actividad · {msg.steps.length} pasos</summary>
                    {msg.steps.map((v, j) => (
                      <small key={j}>{v}</small>
                    ))}
                  </details>
                ) : null}

                {msg !== pending && (
                  <>
                    <div className="flex">
                      {msg.source && (
                        <Btn
                          className="source"
                          onClick={() => {
                            if (get(msg.source)?.kind === "task")
                              visit(get(msg.source)!);
                            else if (onQuote && msg.source === document?.id)
                              onQuote(msg.quote || "");
                            else view(msg);
                          }}
                        >
                          <BookOpen />
                          {get(msg.source)?.name} · {(msg.revision || 0) + 1}
                        </Btn>
                      )}
                    </div>
                    <div className="flex">
                      <Btn label="Copiar respuesta" onClick={() => copy(msg.a)}>
                        <Copy />
                      </Btn>
                      <Btn label="Reintentar" onClick={() => ask(msg.q)}>
                        <RotateCcw />
                      </Btn>
                      {msg.artifact && get(msg.artifact) ? (
                        <Btn
                          className="outline"
                          onClick={() => visit(get(msg.artifact)!)}
                        >
                          Abrir informe
                        </Btn>
                      ) : (
                        <Btn
                          onClick={() => {
                            const d = row(
                              "doc",
                              "Borrador · " + msg.q.slice(0, 35),
                              { matter, text: msg.a },
                            );
                            save(d, "Borrador creado");
                            visit(d);
                          }}
                        >
                          <FilePenLine />
                          Crear borrador
                        </Btn>
                      )}
                      {onSuggest && (
                        <Btn
                          onClick={() =>
                            onSuggest(msg.a.split("\n\n")[1] || msg.a)
                          }
                        >
                          Proponer cambio
                        </Btn>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
            <div ref={end} />
          </div>
        )}
        <div className="composeArea">
          {selection && (
            <Btn
              className="source"
              onClick={() => write("Mejora esta redacción · " + selection)}
            >
              <Scissors />
              Usar selección
            </Btn>
          )}
          {error && <p role="alert">{error}</p>}{" "}
          <div
            className="composer"
            onDragOver={(e) => e.preventDefault()}
            onDrop={async (e) => {
              e.preventDefault();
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
            {selected.length > 0 && (
              <div className="flex">
                {selected.map((d) => (
                  <Btn
                    key={d.id}
                    className="pill"
                    onClick={() => choose(ids.filter((x) => x !== d.id))}
                  >
                    {d.name}
                    <X />
                  </Btn>
                ))}
              </div>
            )}
            <textarea
              readOnly={!!pending}
              ref={area}
              rows={2}
              placeholder={
                model === "Objetivo"
                  ? "Describe el resultado que necesitas…"
                  : "Pregunta o delega un objetivo…"
              }
              aria-label="Consulta"
              value={q}
              onChange={(e) => {
                write(e.target.value);
                sessionStorage.setItem(draftKey, e.target.value);
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  ask(q);
                }
              }}
            />
            <div className="between">
              <div className="flex">
                <Btn
                  label="Adjuntar documentos"
                  onClick={() => show("Documentos")}
                >
                  <Paperclip />
                </Btn>
                {!embedded && (
                  <Picker
                    kind="case"
                    value={matter}
                    empty="Despacho"
                    onChange={(v) => {
                      if (messages.length)
                        go(v ? "/assistant/" + v : "/assistant");
                      else {
                        setMatter(v);
                        choose([]);
                      }
                    }}
                  />
                )}
                <Controls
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
                <select
                  aria-label="Modo del agente"
                  value={model}
                  onChange={(e) => modelSet(e.target.value)}
                >
                  <option>Consulta</option>
                  <option>Objetivo</option>
                </select>
                <Btn
                  label={pending ? "Detener" : "Enviar"}
                  className="send primary"
                  disabled={!pending && !q.trim()}
                  onClick={() => {
                    if (pending) {
                      timer.current?.abort();
                      write(pending.q);
                      wait(undefined);
                    } else ask(q);
                  }}
                >
                  {pending ? <Square /> : <ArrowUp />}
                </Btn>
              </div>
            </div>
          </div>
          <small className="center">
            {p.ollama ? "Ollama · " + p.ollama : "Extracción local"} ·{" "}
            {model === "Objetivo"
              ? "Entrega en Biblioteca"
              : "Verifica las fuentes"}
          </small>
        </div>
      </div>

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
      {source && cited && (
        <aside className="sourcePanel stack">
          <div className="between">
            <h3>{cited.name}</h3>
            <Btn label="Cerrar fuente" onClick={() => view(undefined)}>
              <X />
            </Btn>
          </div>
          <small>Versión {(source.revision || 0) + 1}</small>
          <p className="pre">
            {at >= 0 ? (
              <>
                {citedText.slice(0, at)}
                <mark>{quote}</mark>
                {citedText.slice(at + quote.length)}
              </>
            ) : (
              quote
            )}
          </p>
          <A to={"/studio/" + cited.id}>Abrir documento actual</A>
        </aside>
      )}
    </div>
  );
}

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
  SlidersHorizontal,
  Clock3,
  Scissors,
  X,
  MessageSquare,
  Scale,
  FileText,
  Columns2,
  CalendarDays,
  ChevronRight,
} from "lucide-react";
import { inspect, useApp, go, save, visit, update, copy } from "./store";
import { row, fold, lines, dateLabel, type Item, type Message } from "./model";
import { A, Btn, Header, Modal, Multi, Picker, Rows } from "./ui";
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
      <Header title={chat?.name || "Asistente"}>
        <Btn className="outline" onClick={() => inspect("history")}>
          <Clock3 />
          Historial
        </Btn>
        <Btn
          label="Nueva conversación"
          onClick={() => go("/assistant/new/" + crypto.randomUUID())}
        >
          <Plus />
        </Btn>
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
    [model, modelSet] = useState(p.model || "Jurídico");
  const current = get(chatId),
    messages = current?.messages || [];
  const all = list("doc").filter((d) => !matter || d.matter === matter);
  const selected = all.filter((d) => ids.includes(d.id));
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [pending, messages.length]);
  const fresh = !messages.length && !pending;
  function ask(question: string, scope = matter) {
    if (!question.trim() || pending) return;
    if (!scope && !ids.length) {
      show("Documentos");
      return;
    }
    const docs = ids.length
      ? selected
      : list("doc").filter((d) => d.matter === scope);
    const item =
      current ||
      row("chat", question.slice(0, 52), {
        matter: scope,
        ids,
        parent: document?.id,
      });
    const message = answer(question, docs, list("task"), get(scope));
    if (p.tone === "Conciso" || model === "Rápido")
      message.a = message.a.split("\n\n").slice(0, 2).join("\n\n");
    if (model === "Detallado")
      message.a +=
        "\n\nSe consultaron " + docs.length + " documentos de demostración.";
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
    sessionStorage.removeItem(draftKey);
    write("");
    wait({ ...message, a: "" });
    let n = 0;
    timer.current = setInterval(() => {
      n += Math.max(10, Math.ceil(message.a.length / 22));
      if (n < message.a.length) {
        wait({ ...message, a: message.a.slice(0, n) });
        return;
      }
      clearInterval(timer.current!);
      wait(undefined);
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
      identify(item.id);
      if (!embedded && !current) visit(item);
    }, 65);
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
    write(d.text || d.name);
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
  const tools = list("tool");
  const recent = list("case").slice(0, 3);
  return (
    <div className={"chatwrap " + (embedded ? "embedded" : "")}>
      <div className={"conversation " + (fresh ? "fresh" : "")}>
        {fresh ? (
          <div className="greet">
            <Brand />
            <h2>
              {embedded
                ? "Asistente del expediente"
                : "Hola, " + p.name.split(" ")[0]}
            </h2>
            {!embedded && <p>¿En qué vamos a trabajar hoy?</p>}
            {!q &&
              !ids.length &&
              !matter &&
              get("exp0") &&
              !get("exp0")?.trash && (
                <Btn
                  className="example"
                  onClick={() => {
                    setMatter("exp0");
                    ask("¿Cómo se renueva el contrato?", "exp0");
                  }}
                >
                  Probar con {get("exp0")?.name} <ArrowUp />
                </Btn>
              )}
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
                <div className="pre">{msg.a || "Consultando documentos…"}</div>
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
          {q.startsWith("/") && (
            <div className="panel flex">
              {tools
                .filter((d) => fold(d.name).includes(fold(q.slice(1))))
                .map((d) => (
                  <Btn key={d.id} onClick={() => applyTool(d)}>
                    {d.name}
                  </Btn>
                ))}
            </div>
          )}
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
              ref={area}
              rows={2}
              placeholder="Escribe una consulta o usa / para ver herramientas"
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
                    empty="Sin expediente"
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
                <Btn label="Herramientas" onClick={() => show("Herramientas")}>
                  <Scale />
                </Btn>
              </div>
              <div className="flex">
                <select
                  aria-label="Modelo de demostración"
                  value={model}
                  onChange={(e) => modelSet(e.target.value)}
                >
                  <option>Jurídico</option>
                  <option>Rápido</option>
                  <option>Detallado</option>
                </select>
                <Btn
                  label={pending ? "Detener" : "Enviar"}
                  className="send primary"
                  disabled={!pending && !q.trim()}
                  onClick={() => {
                    if (pending) {
                      clearInterval(timer.current!);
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
            Simulación local · Verifica las fuentes antes de usar una respuesta.
          </small>
        </div>
        {fresh && !embedded && (
          <div className="quick stack">
            <div className="flex center">
              {tools
                .filter((d) => d.star || d.memory)
                .slice(0, 4)
                .map((d, i) => {
                  const Icon = [FileText, Scale, FilePenLine, Columns2][i];
                  return (
                    <Btn
                      key={d.id}
                      className="outline"
                      onClick={() => applyTool(d)}
                    >
                      <Icon />
                      {d.name}
                    </Btn>
                  );
                })}
              <Btn
                onClick={() => inspect("compare", undefined, ids.slice(0, 2))}
                className="outline"
              >
                <Columns2 />
                Comparar
              </Btn>
              <Btn
                label="Configurar accesos"
                onClick={() => show("Acciones rápidas")}
              >
                <SlidersHorizontal />
              </Btn>
            </div>
            <div className="between">
              <h3>Retomar trabajo</h3>
              <A to="/cases">
                Ver expedientes <ChevronRight />
              </A>
            </div>
            <div className="recents">
              {recent.map((d, i) => {
                const I = [Scale, MessageSquare, CalendarDays][i];
                return (
                  <A key={d.id} to={"/cases/" + d.id}>
                    <I />
                    <b>{d.name}</b>
                    <small>{d.folio}</small>
                  </A>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {pick && (
        <Modal title={pick} exit={() => show("")}>
          {pick === "Documentos" ? (
            <>
              <small>
                Selecciona al menos un documento o asigna un expediente para
                poder consultar.
              </small>
              <Multi items={all} selected={ids} set={choose} />
              <label>
                Subir archivo
                <input
                  type="file"
                  multiple
                  onChange={async (e) =>
                    choose(
                      ids.concat(
                        await importFiles(
                          Array.from(e.target.files || []),
                          matter,
                        ),
                      ),
                    )
                  }
                />
              </label>
              <Btn className="primary" onClick={() => show("")}>
                Aplicar selección
              </Btn>
            </>
          ) : pick === "Herramientas" ? (
            <Rows items={tools} onSelect={applyTool} />
          ) : (
            tools.map((d) => (
              <label key={d.id}>
                <input
                  type="checkbox"
                  checked={!!(d.star || d.memory)}
                  onChange={() =>
                    update(d.id, { star: !(d.star || d.memory), memory: false })
                  }
                />
                {d.name}
              </label>
            ))
          )}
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

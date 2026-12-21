import { useMemo, useRef, useState, useEffect } from "react";
import type { Editor } from "@tiptap/react";
import { Search, X, TextSelect, ChevronLeft, ChevronRight } from "lucide-react";
import { attached } from "./comment-anchors";
import { fold, type Note } from "./model";
import { Btn } from "./ui";

type Block = { text: string; at: number; end: number; level: number };
export function structure(doc: Editor["state"]["doc"], name: string) {
  const blocks: Block[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;
    const text = node.textContent.trim();
    if (!text) return false;
    const clause =
      node.type.name === "paragraph" &&
      text.length <= 120 &&
      /^(?:(?:(?:v[ií]g[eé]sima|d[eé]cima|trig[eé]sima)\s*)?(?:primera|segunda|tercera|cuarta|quinta|sexta|s[eé]ptima|octava|novena)|d[eé]cima|vig[eé]sima|cl[aá]usula +[0-9ivxlcdm]+|art[ií]culo +[0-9]+)[.ª:–—-]+\s*\S/iu.test(
        text,
      );
    const title =
      pos === 0 && fold(text) === fold(name.replace(/\.[^.]+$/, ""));
    const level = title
      ? 0
      : node.type.name === "heading"
        ? Number(node.attrs.level)
        : clause
          ? 1
          : 0;
    blocks.push({ text, at: pos + 1, end: pos + 1 + node.content.size, level });
    return false;
  });
  return blocks;
}

export function DocumentMap({
  ed,
  blocks,
  close,
  notes,
  review: inspectClauses,
  activate,
  comment,
}: {
  ed: Editor;
  blocks: Block[];
  close: () => void;
  notes: Note[];
  review: () => void;
  activate: (index: number) => void;
  comment?: () => void;
}) {
  const [review, showReview] = useState(false);
  const pending = notes.map((n, i) => ({ n, i })).filter(({ n }) => !n.done);
  const [query, search] = useState("");
  const [limit, more] = useState(40);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const headings = useMemo(() => blocks.filter((b) => b.level), [blocks]);
  const term = fold(query.trim());
  const matches = term
    ? blocks.filter((b) => fold(b.text).includes(term))
    : headings;
  const current = headings.findLastIndex(
    (h) => h.at <= ed.state.selection.from,
  );
  const visibleCount = term ? limit : Math.max(limit, current + 1);
  const section = headings[current];
  const next = headings[current + 1];
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(
      '[aria-current="location"]',
    );
    if (el && list.current) {
      const bounds = list.current.getBoundingClientRect(),
        item = el.getBoundingClientRect();
      if (item.top < bounds.top || item.bottom > bounds.bottom)
        el.scrollIntoView({ block: "nearest" });
    }
  }, [current, review, term]);
  function jump(b: Block, select = false) {
    const end = select
      ? (blocks.findLast((x) => !next || x.at < next.at)?.end ?? b.end)
      : b.at;
    close();
    ed.commands.setTextSelection({ from: b.at, to: Math.max(b.at, end) });
    ed.view.focus();

    const node = ed.view.nodeDOM(b.at - 1);
    if (node instanceof HTMLElement)
      node.scrollIntoView({ block: "center", inline: "nearest" });
  }
  return (
    <aside className="documentMap" aria-label="Navegación del documento">
      <div className="between">
        <b>Documento</b>
      </div>
      <div className="mapModes">
        <Btn aria-pressed={!review} onClick={() => showReview(false)}>
          Índice <small>{headings.length}</small>
        </Btn>
        <Btn aria-pressed={review} onClick={() => showReview(true)}>
          Pendientes <small>{pending.length}</small>
        </Btn>
      </div>
      {review ? (
        <div className="mapReview">
          {!pending.length && (
            <p>No hay comentarios ni propuestas pendientes.</p>
          )}
          {pending.map(({ n, i }) => {
            const linked = attached(ed.state.doc, n);
            const heading = linked
              ? headings.findLast((h) => h.at <= n.from)
              : undefined;
            return (
              <Btn
                key={i}
                onClick={() => {
                  close();
                  if (linked)
                    ed.chain()
                      .focus()
                      .setTextSelection({ from: n.from, to: n.to })
                      .scrollIntoView()
                      .run();
                  activate(i);
                }}
              >
                <small>
                  {n.change ? "Propuesta" : "Comentario"} ·{" "}
                  {n.author || "Sin autor"}
                </small>
                <b>
                  {linked
                    ? heading?.text || "Inicio del texto"
                    : "Sin ancla en el texto"}
                </b>
                <span>{n.body}</span>
              </Btn>
            );
          })}
          {comment && (
            <Btn
              className="outline"
              onClick={() => {
                close();
                comment();
              }}
            >
              Comentar selección
            </Btn>
          )}
        </div>
      ) : (
        <>
          <div className="mapSearch">
            <Search size={15} />
            <input
              ref={field}
              type="text"
              aria-label="Buscar en el documento"
              placeholder="Buscar en el texto"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                more(40);
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Escape") {
                  search("");
                  ed.view.focus();
                }
                if (e.key === "Enter" && matches[0]) jump(matches[0]);
              }}
            />
            {query && (
              <Btn
                label="Limpiar búsqueda del documento"
                onClick={() => {
                  search("");
                  field.current?.focus();
                }}
              >
                <X />
              </Btn>
            )}
          </div>
          {!term && (
            <Btn className="reviewLink" onClick={inspectClauses}>
              <TextSelect />
              Revisión por cláusulas
            </Btn>
          )}
          {term && (
            <small role="status">
              {matches.length === 1
                ? "1 párrafo encontrado"
                : matches.length + " párrafos encontrados"}
            </small>
          )}
          <div className="mapList" ref={list}>
            {!matches.length && (
              <p>
                {term
                  ? "Sin coincidencias. Prueba otra palabra."
                  : "Aplica un título o escribe una cláusula para verla aquí."}
              </p>
            )}
            {matches.slice(0, visibleCount).map((b, i) => {
              const start = Math.max(
                0,
                b.text.length <= 110 ? 0 : fold(b.text).indexOf(term) - 40,
              );
              const offset = fold(b.text).indexOf(term) - start;
              return (
                <Btn
                  key={b.at}
                  title={b.text.slice(0, 240)}
                  aria-current={
                    (
                      term
                        ? ed.state.selection.$from.start() === b.at
                        : section === b
                    )
                      ? "location"
                      : undefined
                  }
                  style={{ paddingLeft: 10 + Math.max(0, b.level - 1) * 10 }}
                  onClick={() => jump(b)}
                >
                  <small aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </small>
                  <span>
                    {term ? (
                      <>
                        {start ? "…" : ""}
                        {b.text.slice(start, start + offset)}
                        <mark>
                          {b.text.slice(
                            start + offset,
                            start + offset + term.length,
                          )}
                        </mark>
                        {b.text.slice(
                          start + offset + term.length,
                          start + offset + term.length + 55,
                        )}
                        {b.text.length > start + offset + term.length + 55
                          ? "…"
                          : ""}
                      </>
                    ) : (
                      b.text
                    )}
                  </span>
                </Btn>
              );
            })}
            {visibleCount < matches.length && (
              <Btn onClick={() => more(visibleCount + 40)}>
                Mostrar más resultados
              </Btn>
            )}
          </div>
          <div className="sectionTools">
            <div className="between">
              <small>
                {section
                  ? "Sección " + (current + 1) + " de " + headings.length
                  : "Inicio del texto"}
              </small>
              <div className="flex">
                <Btn
                  disabled={current <= 0}
                  label="Sección anterior"
                  onClick={() => jump(headings[current - 1])}
                >
                  <ChevronLeft />
                </Btn>
                <Btn
                  disabled={!next}
                  label="Sección siguiente"
                  onClick={() => jump(next)}
                >
                  <ChevronRight />
                </Btn>
              </div>
            </div>
            <Btn
              className="outline"
              disabled={!section}
              onClick={() => jump(section, true)}
            >
              <TextSelect />
              Seleccionar sección
            </Btn>
          </div>
        </>
      )}
    </aside>
  );
}

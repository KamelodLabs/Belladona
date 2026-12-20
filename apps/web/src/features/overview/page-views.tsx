import { useRef, useLayoutEffect, useState, type CSSProperties } from "react";
import type { Editor } from "@tiptap/react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  File,
  ScrollText,
  Maximize2,
  ChevronDown,
  Minus,
  Plus,
  X,
} from "lucide-react";
import { dimensions, outputPaper } from "./paper";
import type { Item } from "./model";
import { rich } from "./reader";
import { plain } from "./files";
import { EditorMenu } from "./toolbar";
import { Btn } from "./ui";
import { useView } from "./view";

const pixels = 96 / 25.4;
const gap = 24;
type Font = { fontFamily: string; fontSize: string };

export function usePageViews(
  canvas: React.RefObject<HTMLDivElement | null>,
  doc: Item,
  editor: Editor | null,
  font: Font,
) {
  const [width, measure] = useState(0);
  const [narrow, setNarrow] = useState(false);
  const [preview, show] = useState(0);
  const [mode, switchMode] = useView<string>("writing", "auto");
  const [zoom, scale] = useView<number>("scale", 0);
  const p = outputPaper(doc.paper);
  const size = dimensions(p);
  useLayoutEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const observer = new ResizeObserver(([e]) => {
      measure(e.contentRect.width);
      setNarrow(node.getBoundingClientRect().width < 650);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [editor, canvas]);
  const continuous = mode === "continuous" || (mode === "auto" && narrow);
  const fit = width ? Math.floor((100 * width) / (size.width * pixels)) : 100;
  const percent =
    zoom > 0 ? zoom : continuous ? 100 : zoom === -1 ? fit : Math.min(100, fit);
  const style = {
    ...font,
    "--paper-width": size.width + "mm",
    "--paper-height": size.height + "mm",
    "--text-height": size.height - p.top - p.bottom + "mm",
    "--paper-padding": [p.top, p.right, p.bottom, p.left]
      .map((n) => n + "mm")
      .join(" "),
    "--paper-scale": percent / 100,
  } as CSSProperties;
  return {
    style,
    continuous,
    controls: editor && (
      <>
        <EditorMenu
          title="Vista y zoom"
          icon={
            <>
              <BookOpen />
              {percent}%<ChevronDown />
            </>
          }
        >
          <div className="viewOptions">
            <strong>Escritura</strong>
            <div>
              <Btn
                aria-pressed={!continuous}
                onClick={() => {
                  switchMode("paper");
                  scale(0);
                }}
              >
                <File />
                Papel
              </Btn>
              <Btn
                aria-pressed={continuous}
                onClick={() => {
                  switchMode("continuous");
                  scale(0);
                }}
              >
                <ScrollText />
                Sin páginas
              </Btn>
            </div>
            <strong>Vista previa · Solo lectura</strong>
            <div>
              <Btn onClick={() => show(1)}>
                <File />
                Una página
              </Btn>
              <Btn onClick={() => show(2)}>
                <BookOpen />
                Varias páginas
              </Btn>
            </div>
            <label>
              Zoom de escritura · {percent} %
              <input
                aria-label="Zoom"
                type="range"
                min={25}
                max={200}
                step={5}
                value={percent}
                onChange={(e) => scale(+e.target.value)}
              />
            </label>
            <div>
              {[75, 100, 125].map((n) => (
                <Btn
                  key={n}
                  aria-pressed={percent === n}
                  onClick={() => scale(n)}
                >
                  {n} %
                </Btn>
              ))}
            </div>
            <Btn onClick={() => scale(-1)}>
              <Maximize2 />
              Ajustar al ancho
            </Btn>
          </div>
        </EditorMenu>
        {!!preview && (
          <Preview
            doc={doc}
            font={font}
            initial={preview}
            editor={editor}
            exit={() => show(0)}
          />
        )}
      </>
    ),
  };
}

function Preview({
  doc,
  font,
  initial,
  editor,
  exit,
}: {
  doc: Item;
  font: Font;
  initial: number;
  editor: Editor;
  exit: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  const [viewport, resize] = useState({ width: 1, height: 1 });
  const [pages, count] = useState(1);
  const [columns, pair] = useState(initial);
  const [index, go] = useState(0);
  const [zoom, scale] = useState(0);
  const p = outputPaper(doc.paper);
  const size = dimensions(p);
  const width = size.width * pixels,
    height = size.height * pixels;
  const stride = width + gap;
  const spread = stride * columns - gap;
  const fit = (viewport.width - 32) / spread;
  const ratio = Math.max(
    0.05,
    zoom || Math.min(fit, (viewport.height - 32) / height, 1),
  );
  const page = Math.floor(Math.min(index, pages - 1) / columns) * columns;

  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    const node = area.current!;
    const observer = new ResizeObserver(() =>
      resize({ width: node.clientWidth, height: node.clientHeight }),
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      dialog.close();
      if (!editor.isDestroyed) editor.view.focus();
    };
  }, [editor]);
  useLayoutEffect(() => {
    const body = flow.current!;
    // CSS fragments the single passive text flow into physical columns.
    // Measure overflow again after media and fonts settle, not on visual zoom.
    const measure = () =>
      count(1 + Math.round((body.scrollWidth - body.clientWidth) / stride));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    body.querySelectorAll("img").forEach((img) => observer.observe(img));
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [stride]);
  useLayoutEffect(() => {
    area.current?.scrollTo(0, 0);
  }, [page, columns]);
  function navigate(n: number) {
    // Don't strand keyboard focus when navigation disables the active arrow.
    area.current?.focus({ preventScroll: true });
    go(Math.max(0, Math.min(pages - 1, n)));
  }
  function change(n: number) {
    pair(n);
    scale(0);
  }
  return (
    <dialog
      className="pageDialog"
      aria-label="Vista previa de páginas"
      ref={modal}
      onCancel={exit}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        const destination: Record<string, number> = {
          ArrowRight: page + columns,
          ArrowLeft: page - columns,
          Home: 0,
          End: pages - 1,
        };
        if (
          !e.altKey &&
          !e.ctrlKey &&
          !e.metaKey &&
          Object.hasOwn(destination, e.key)
        ) {
          e.preventDefault();
          navigate(destination[e.key]);
        }
      }}
    >
      <div className="between pageTop">
        <div>
          <b>{doc.name}</b>
          <small>Vista previa · Solo lectura</small>
        </div>
        <Btn label="Volver al documento" onClick={exit}>
          Volver
          <X />
        </Btn>
      </div>
      <div
        className="pageViewport"
        ref={area}
        tabIndex={-1}
        role="region"
        aria-label="Páginas del documento"
      >
        <div
          className="pageClip"
          style={{
            width: (Math.min(columns, pages - page) * stride - gap) * ratio,
            height: height * ratio,
          }}
        >
          <div
            className="pageTrack"
            style={{
              transform:
                "scale(" + ratio + ") translateX(" + -page * stride + "px)",
              width: stride * pages - gap,
              height,
              ...font,
            }}
          >
            {Array.from({ length: pages }, (_, i) => (
              <div
                key={i}
                className="pageFrame"
                aria-hidden="true"
                style={{
                  width,
                  height,
                  left: i * stride,
                  paddingInline:
                    p.left * pixels + "px " + p.right * pixels + "px",
                }}
              >
                <div style={{ height: p.top * pixels }}>{p.header}</div>
                <div
                  className="pageFoot"
                  data-number={p.numbering}
                  style={{ height: p.bottom * pixels }}
                >
                  <span>{p.footer}</span>
                  {p.numbering !== "none" && <span>{i + 1}</span>}
                </div>
              </div>
            ))}
            <div
              className="sheet pageFlow"
              ref={flow}
              style={{
                left: p.left * pixels,
                top: p.top * pixels,
                width: width - (p.left + p.right) * pixels,
                height: height - (p.top + p.bottom) * pixels,
                columnGap: gap + (p.left + p.right) * pixels,
              }}
            >
              {rich(doc.json || plain(doc.text || doc.name))}
            </div>
          </div>
        </div>
      </div>
      <div className="pageControls">
        <div>
          <Btn
            label="Una página"
            aria-pressed={columns === 1}
            onClick={() => change(1)}
          >
            <File />
          </Btn>
          <Btn
            label="Varias páginas"
            aria-pressed={columns === 2}
            onClick={() => change(2)}
          >
            <BookOpen />
          </Btn>
        </div>
        <div>
          <Btn
            label="Página anterior"
            disabled={!page}
            onClick={() => navigate(page - columns)}
          >
            <ArrowLeft />
          </Btn>
          <output aria-label="Páginas visibles">
            {page + 1}
            {columns === 2 && page + 1 < pages ? "–" + (page + 2) : ""} de{" "}
            {pages}
          </output>
          <Btn
            label="Página siguiente"
            disabled={page + columns >= pages}
            onClick={() => navigate(page + columns)}
          >
            <ArrowRight />
          </Btn>
        </div>
        <div>
          <Btn
            label="Reducir"
            disabled={ratio <= 0.15}
            onClick={() => scale(Math.max(0.15, ratio - 0.1))}
          >
            <Minus />
          </Btn>
          <Btn label="Ajustar a la ventana" onClick={() => scale(0)}>
            {Math.round(ratio * 100)} %
          </Btn>
          <Btn
            label="Ampliar"
            disabled={ratio >= 2}
            onClick={() => scale(Math.min(2, ratio + 0.1))}
          >
            <Plus />
          </Btn>
          <Btn label="Ajustar al ancho" onClick={() => scale(fit)}>
            <Maximize2 />
          </Btn>
        </div>
      </div>
    </dialog>
  );
}

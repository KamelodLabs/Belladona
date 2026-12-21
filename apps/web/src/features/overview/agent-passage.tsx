import type { Editor } from "@tiptap/react";
import {
  ChevronLeft,
  ChevronRight,
  FilePenLine,
  MessageSquarePlus,
} from "lucide-react";
import type { structure } from "./document-map";
import { Btn } from "./ui";
export function AgentPassage({
  ed,
  blocks,
  edit,
  comment,
}: {
  ed: Editor;
  blocks: ReturnType<typeof structure>;
  edit?: () => void;
  comment?: () => void;
}) {
  const { from, to, empty } = ed.state.selection;
  const paragraphs = blocks.filter(
    (b, i) =>
      !b.level && (i > 0 || ed.state.doc.firstChild?.type.name !== "heading"),
  );
  if (!paragraphs.length)
    return (
      <p>
        Escribe un párrafo en la hoja para poder comentarlo o proponer cambios.
      </p>
    );
  const next = paragraphs.findIndex((b) => b.end >= from);
  const index = next < 0 ? paragraphs.length - 1 : next;
  const block = paragraphs[index];
  const title = blocks.findLast((b) => b.level && b.at <= block.at)?.text;
  const excerpt = empty ? block.text : ed.state.doc.textBetween(from, to, " ");
  function select(i: number) {
    const b = paragraphs[i];
    ed.chain()
      .setTextSelection({ from: b.at, to: b.end })
      .scrollIntoView()
      .run();
  }
  function act(run: () => void) {
    if (empty) select(index);
    run();
  }
  return (
    <div className="agentPassage">
      <div className="between">
        <small>
          {empty ? "Párrafo" : "Selección"} · {index + 1} de {paragraphs.length}
        </small>
        <div className="flex">
          <Btn
            label="Párrafo anterior"
            disabled={!index}
            onClick={() => select(index - 1)}
          >
            <ChevronLeft />
          </Btn>
          <Btn
            label="Párrafo siguiente"
            disabled={index === paragraphs.length - 1}
            onClick={() => select(index + 1)}
          >
            <ChevronRight />
          </Btn>
        </div>
      </div>
      <strong>{title || "Texto del documento"}</strong>
      <blockquote>{excerpt}</blockquote>
      <div className="flex">
        {edit && (
          <Btn onClick={() => act(edit)}>
            <FilePenLine />
            Proponer cambio
          </Btn>
        )}
        {comment && (
          <Btn onClick={() => act(comment)}>
            <MessageSquarePlus />
            Comentar
          </Btn>
        )}
      </div>
    </div>
  );
}

import type { Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { TextSelection } from "@tiptap/pm/state";
import {
  addColumnAfter,
  addRowAfter,
  deleteRow,
  deleteColumn,
  deleteTable,
} from "@tiptap/pm/tables";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Columns2, Rows2, Trash2 } from "lucide-react";
import { Btn } from "./ui";
import { toast } from "./store";

const across = 6,
  down = 5;
export function TableSize({ ed, back }: { ed: Editor; back: () => void }) {
  const grid = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState("1");
  const [cols, setCols] = useState("1");
  const [active, move] = useState(0);
  useLayoutEffect(() => {
    grid.current?.querySelector("button")?.focus();
  }, []);
  function select(i: number) {
    setRows(String(1 + Math.floor(i / across)));
    setCols(String(1 + (i % across)));
  }
  function insert(height: number, width: number) {
    if (ed.isDestroyed || !ed.isEditable) return;
    const table = ed.schema.nodeFromJSON({
      type: "table",
      content: Array.from({ length: height }, () => ({
        type: "tableRow",
        content: Array.from({ length: width }, () => ({
          type: "tableCell",
          content: [{ type: "paragraph" }],
        })),
      })),
    });
    const { state, view } = ed;
    const tr = closeHistory(state.tr).replaceSelectionWith(table);
    if (!tr.docChanged)
      return toast("Coloca el cursor en un párrafo editable.");
    let cell: number | undefined;
    tr.doc.descendants((node, pos) => {
      if (node === table) {
        cell = pos + 3;
        return false;
      }
    });
    if (cell !== undefined) tr.setSelection(TextSelection.create(tr.doc, cell));
    view.dispatch(tr.scrollIntoView());
    grid.current?.closest<HTMLElement>("[popover]")?.hidePopover();
    view.focus();
  }
  return (
    <form
      className="tableSize"
      onSubmit={(e) => {
        e.preventDefault();
        insert(Number(rows), Number(cols));
      }}
    >
      <div className="between">
        <Btn label="Volver a Insertar" data-keep onClick={back}>
          <ArrowLeft />
          Tabla
        </Btn>
        <output>
          {rows || "–"} × {cols || "–"}
        </output>
      </div>
      <div
        className="sizeGrid"
        role="group"
        aria-label="Filas y columnas"
        ref={grid}
      >
        {Array.from({ length: across * down }, (_, i) => {
          const row = 1 + Math.floor(i / across),
            column = 1 + (i % across);
          return (
            <Btn
              key={i}
              data-keep
              tabIndex={active === i ? 0 : -1}
              label={
                row +
                (row === 1 ? " fila, " : " filas, ") +
                column +
                (column === 1 ? " columna" : " columnas")
              }
              data-highlight={row <= Number(rows) && column <= Number(cols)}
              onFocus={() => {
                move(i);
                select(i);
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") select(i);
              }}
              onClick={() => insert(row, column)}
              onKeyDown={(e) => {
                const destinations: Record<string, number> = {
                  ArrowLeft: i - (column > 1 ? 1 : 0),
                  ArrowRight: i + (column < across ? 1 : 0),
                  ArrowDown: i + (row < down ? across : 0),
                  ArrowUp: i - (row > 1 ? across : 0),
                };
                const next = destinations[e.key];
                if (next === undefined) return;
                e.preventDefault();
                (grid.current?.children[next] as HTMLElement)?.focus();
              }}
            />
          );
        })}
      </div>
      <div className="sizeInputs">
        <label>
          Filas
          <input
            required
            type="number"
            min={1}
            max={50}
            value={rows}
            onChange={(e) => setRows(e.target.value)}
          />
        </label>
        <label>
          Columnas
          <input
            required
            type="number"
            min={1}
            max={12}
            value={cols}
            onChange={(e) => setCols(e.target.value)}
          />
        </label>
      </div>
      <button data-keep className="primary">
        Insertar tabla
      </button>
    </form>
  );
}

export function TableActions({ ed }: { ed: Editor }) {
  return (
    <>
      {(
        [
          ["Añadir fila", Rows2, addRowAfter],
          ["Añadir columna", Columns2, addColumnAfter],
          ["Eliminar fila", Rows2, deleteRow],
          ["Eliminar columna", Columns2, deleteColumn],
          ["Eliminar tabla", Trash2, deleteTable],
        ] as const
      ).map(([label, Icon, command]) => (
        <Btn
          key={label}
          className={command === deleteTable ? "danger" : undefined}
          onClick={() => {
            if (!ed.isEditable) return;
            ed.view.dispatch(closeHistory(ed.state.tr));
            if (!command(ed.state, ed.view.dispatch))
              toast("Coloca el cursor en una celda.");
            ed.view.focus();
          }}
        >
          <Icon />
          {label}
        </Btn>
      ))}
    </>
  );
}

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useState, type ReactNode } from "react";
import type { Item } from "./model";
export function FileRow({
  item,
  children,
  open,
  receive,
}: {
  item: Item;
  children: ReactNode;
  open: () => void;
  receive: (files: File[]) => void;
}) {
  const folder = item.kind === "folder";
  const drag = useDraggable({ id: item.id, disabled: folder || item.trash });
  const drop = useDroppable({ id: item.id, disabled: !folder || item.trash });
  const [external, set] = useState(false);
  return (
    <div
      className={
        "file " +
        (drop.isOver || external ? "target " : "") +
        (drag.isDragging ? "picked" : "")
      }
      data-destination={folder && !item.trash ? item.id : undefined}
      ref={folder ? drop.setNodeRef : drag.setNodeRef}
      {...drag.listeners}
      onClick={(e) => {
        if (
          !item.trash &&
          !(e.target as Element).closest("button,input,a,[popover]")
        )
          open();
      }}
      onDragOver={(e) => {
        if (folder && !item.trash) {
          e.preventDefault();
          set(true);
        }
      }}
      onDragLeave={() => set(false)}
      onDrop={(e) => {
        if (folder && !item.trash) {
          e.preventDefault();
          e.stopPropagation();
          set(false);
          receive(Array.from(e.dataTransfer.files));
        }
      }}
    >
      {children}
    </div>
  );
}
export function UpTarget({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <span
      data-destination={id}
      ref={setNodeRef}
      className={isOver ? "target" : ""}
    >
      {children}
    </span>
  );
}

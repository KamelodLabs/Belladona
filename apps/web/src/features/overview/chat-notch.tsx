import { useRef, useState, type PointerEvent } from "react";
import styles from "./overview.module.css";

export function ChatNotch({ onOpen }: { onOpen: () => void }) {
  const [position, setPosition] = useState(50);
  const gesture = useRef<{
    pointerId: number;
    startY: number;
    centerY: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  function move(event: PointerEvent<HTMLButtonElement>) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const distance = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(distance) < 5) return;
    drag.moved = true;
    setPosition(
      Math.min(
        100,
        Math.max(0, ((drag.centerY + distance) / window.innerHeight) * 100),
      ),
    );
  }

  return (
    <button
      type="button"
      className={styles.chatNotch}
      style={{ insetBlockStart: `clamp(70px, ${position}%, 100% - 70px)` }}
      aria-label="Abrir chat desde el notch"
      aria-keyshortcuts="ArrowUp ArrowDown"
      title="Abrir chat. Arrastra o usa las flechas para moverlo."
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        suppressClick.current = false;
        gesture.current = {
          pointerId: event.pointerId,
          startY: event.clientY,
          centerY: bounds.top + bounds.height / 2,
          moved: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={(event) => {
        move(event);
        if (gesture.current?.pointerId !== event.pointerId) return;
        suppressClick.current = gesture.current.moved;
        gesture.current = null;
      }}
      onLostPointerCapture={(event) => {
        if (gesture.current?.pointerId === event.pointerId)
          gesture.current = null;
      }}
      onClick={(event) => {
        if (event.detail === 0 || !suppressClick.current) onOpen();
        suppressClick.current = false;
      }}
      onKeyDown={(event) => {
        const direction = { ArrowUp: -1, ArrowDown: 1 }[event.key];
        if (!direction) return;
        event.preventDefault();
        setPosition((previous) =>
          Math.min(100, Math.max(0, previous + direction * 5)),
        );
      }}
    >
      <span aria-hidden="true">✦</span>
    </button>
  );
}

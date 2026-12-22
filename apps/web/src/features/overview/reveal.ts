// Smoothed text reveal: streamed text appears at a reading pace and catches up
// when it falls behind, so chunk arrival never makes the answer jitter.
import { useEffect, useRef, useState } from "react";

/** Characters per second when the reader is not behind. */
export const READING_CPS = 60;
/** Seconds in which any backlog is cleared. */
export const CATCH_UP = 0.6;

/** Next float position of the reveal cursor after `dt` seconds. */
export function nextReveal(
  cursor: number,
  target: number,
  dt: number,
  reduced = false,
) {
  if (reduced) return target;
  if (cursor >= target) return target;
  const speed = Math.max(READING_CPS, (target - cursor) / CATCH_UP);
  return Math.min(target, cursor + speed * Math.max(0, dt));
}

/** Moves a cut inside a word to the end of that word, so words never flicker in half. */
export function snapToWord(text: string, n: number) {
  if (n <= 0 || n >= text.length) return Math.min(n, text.length);
  if (/\s/.test(text[n - 1]) || /\s/.test(text[n])) return n;
  const end = text.slice(n).search(/\s/);
  return end < 0 ? text.length : n + end;
}

const prefersReduced = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Number of characters of `text` to show. A saved answer (`animate` false)
 * shows in full. A live one follows the text at reading pace until the stream
 * has ended and the cursor has caught up.
 */
export function useSmoothedReveal(
  text: string,
  streaming: boolean,
  animate: boolean,
) {
  const [shown, setShown] = useState(animate ? 0 : text.length);
  const cursor = useRef(shown);
  const latest = useRef({ length: text.length, streaming });
  useEffect(() => {
    latest.current = { length: text.length, streaming };
  });
  useEffect(() => {
    if (!animate) return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const { length, streaming } = latest.current;
      cursor.current = nextReveal(
        cursor.current,
        length,
        (now - last) / 1000,
        prefersReduced(),
      );
      last = now;
      setShown(Math.floor(cursor.current));
      if (streaming || cursor.current < length)
        frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [animate]);
  return animate ? snapToWord(text, shown) : text.length;
}

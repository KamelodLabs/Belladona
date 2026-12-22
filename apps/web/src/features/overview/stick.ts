// Keeps a scrolling conversation anchored to its end while text streams in,
// unless the reader scrolled up. Then it reports `away` so the view can offer
// a way back.
import { useCallback, useEffect, useRef, useState } from "react";

const NEAR = 48;

export function useStickToBottom() {
  const [el, ref] = useState<HTMLElement | null>(null);
  const [away, setAway] = useState(false);
  const stuck = useRef(true);
  useEffect(() => {
    if (!el) return;
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (stuck.current) el.scrollTop = el.scrollHeight;
      });
    };
    const onScroll = () => {
      stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR;
      setAway(!stuck.current);
    };
    const watch = new MutationObserver(follow);
    watch.observe(el, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["data-open", "data-ready"],
    });
    el.addEventListener("scroll", onScroll, { passive: true });
    // Folding a timeline changes height without touching the text.
    el.addEventListener("transitionend", follow);
    follow();
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("transitionend", follow);
    };
  }, [el]);
  /** Back to the end now, and follow new text again. */
  const jump = useCallback(
    (smooth = false) => {
      stuck.current = true;
      setAway(false);
      el?.scrollTo({
        top: el.scrollHeight,
        behavior:
          smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "smooth"
            : "auto",
      });
    },
    [el],
  );
  return { ref, away, jump };
}

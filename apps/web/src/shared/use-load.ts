import { useCallback, useEffect, useRef, useState } from "react";

export const errorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "No se pudo completar. Intenta de nuevo.";

/**
 * Data read through a port: pending while both are unset, then `data` or
 * `error`. `load` must keep its identity between renders.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, set] = useState<{ data?: T; error?: string }>({});
  const turn = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const data = await load();
      if (mine === turn.current) set({ data });
    } catch (error) {
      if (mine === turn.current)
        set(({ data }) => ({ data, error: errorMessage(error) }));
    }
  }, [load]);
  useEffect(() => {
    void reload();
  }, [reload]);
  const retry = () => {
    set({});
    void reload();
  };
  return { ...state, reload, retry };
}

/** One call at a time, with its pending and error states. */
export function useCall() {
  const [busy, set] = useState(false);
  const [failed, fail] = useState("");
  const running = useRef(false);
  const run = async (job: () => Promise<unknown>) => {
    if (running.current) return;
    running.current = true;
    set(true);
    fail("");
    try {
      await job();
    } catch (error) {
      fail(errorMessage(error));
    }
    running.current = false;
    set(false);
  };
  return { busy, failed, run };
}

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { apiBase } from "./config";

const Service = createContext(false);
export const useAgentService = () => useContext(Service);

export function AgentService({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    // With a backend, turns go to it: the local gateway is never asked.
    if (!enabled || apiBase) return;
    const controller = new AbortController();
    fetch("/api/agent/status", { cache: "no-store", signal: controller.signal })
      .then(
        async (response) =>
          response.ok && (await response.json()).available === true,
      )
      .then((value) => {
        if (!controller.signal.aborted) setAvailable(value);
      })
      .catch(() => {
        /* Document-only actions remain available. */
      });
    return () => controller.abort();
  }, [enabled]);
  return (
    <Service.Provider value={enabled && available}>{children}</Service.Provider>
  );
}

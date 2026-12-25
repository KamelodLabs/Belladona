/**
 * Scheduled agent work. The server runs it from the `agent` record; locally
 * `Scheduler` does while the app is open. Pausing is a write of the record.
 */
import type { AgentJob } from "../../contracts";
import { apiBase } from "./config";
import { httpClient } from "./http-repository";

export type SchedulerPort = {
  /** `Ejecutar ahora`. */
  start(jobId: string): Promise<void>;
};

export function localScheduler(
  jobs: () => AgentJob[],
  save: (jobs: AgentJob[]) => void,
): SchedulerPort {
  return {
    async start(id) {
      save(jobs().map((j) => (j.id === id ? { ...j, manual: true } : j)));
    },
  };
}

export function httpScheduler(
  baseUrl: string,
  request?: typeof fetch,
): SchedulerPort {
  const { send } = httpClient(baseUrl, request);
  return {
    async start(id) {
      await send("POST", "agent/jobs/" + encodeURIComponent(id) + "/run");
    },
  };
}

export const serverScheduler = apiBase ? httpScheduler(apiBase) : undefined;

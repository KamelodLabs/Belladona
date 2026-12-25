/**
 * Scheduled agent work. The server runs each member's `job` records and says
 * when the next run is; locally `Scheduler` does while the app is open.
 */
import type { AgentJob } from "../../contracts";
import { apiBase } from "./config";
import { httpClient } from "./http-repository";

export type SchedulerPort = {
  /** `Ejecutar ahora`. */
  start(jobId: string): Promise<void>;
  /** `Pausar` / `Reanudar`. A paused job stays paused until a person says. */
  pause(jobId: string, paused: boolean): Promise<void>;
  remove(jobId: string): Promise<void>;
};

export function localScheduler(
  jobs: () => AgentJob[],
  save: (jobs: AgentJob[]) => void,
): SchedulerPort {
  return {
    async start(id) {
      save(jobs().map((j) => (j.id === id ? { ...j, manual: true } : j)));
    },
    async pause(id, paused) {
      save(jobs().map((j) => (j.id === id ? { ...j, paused } : j)));
    },
    async remove(id) {
      save(jobs().filter((j) => j.id !== id));
    },
  };
}

export function httpScheduler(
  baseUrl: string,
  request?: typeof fetch,
): SchedulerPort {
  const { send } = httpClient(baseUrl, request);
  const job = (id: string) => "agent/jobs/" + encodeURIComponent(id);
  return {
    async start(id) {
      await send("POST", job(id) + "/run");
    },
    async pause(id, paused) {
      await send("PATCH", job(id), { paused });
    },
    async remove(id) {
      await send("DELETE", job(id));
    },
  };
}

export const serverScheduler = apiBase ? httpScheduler(apiBase) : undefined;

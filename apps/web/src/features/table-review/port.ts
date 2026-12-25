/** A review run: the server produces the cells; locally the engine does. */
import type { TableReview } from "../../contracts";
import { apiBase } from "../overview/config";
import { httpClient } from "../overview/http-repository";
import { find } from "../overview/store";
import { cellKey } from "./model";
import { startRun, stopRun } from "./run";

type CellRef = { docId: string; columnId: string };
export type RunStatus = { state: TableReview["state"] };
export type RunPort = {
  /** Cells arrive on the review record while the run goes on. */
  start(reviewId: string, cells: CellRef[]): Promise<RunStatus>;
  status(reviewId: string): Promise<RunStatus>;
  cancel(reviewId: string): Promise<void>;
};

export function localRuns(): RunPort {
  const status = async (id: string): Promise<RunStatus> => {
    const review = find(id);
    return {
      state: (review?.kind === "review" && review.table?.state) || "draft",
    };
  };
  return {
    async start(id, cells) {
      startRun(id, cells.map(cellKey));
      return status(id);
    },
    status,
    async cancel(id) {
      stopRun(id);
    },
  };
}

export function httpRuns(baseUrl: string, request?: typeof fetch): RunPort {
  const { call, send, readAs } = httpClient(baseUrl, request);
  const path = (id: string) => "reviews/" + encodeURIComponent(id) + "/run";
  const read = (response: Response) =>
    readAs<RunStatus>(response, (b) =>
      ["draft", "running", "finished", "stopped"].includes(b.state),
    );
  return {
    async start(id, cells) {
      return read(
        await send("POST", path(id), {
          cells: cells.map(({ docId, columnId }) => ({ docId, columnId })),
        }),
      );
    },
    status: async (id) => read(await call(path(id))),
    async cancel(id) {
      await send("DELETE", path(id));
    },
  };
}

export const runPort = apiBase ? httpRuns(apiBase) : localRuns();

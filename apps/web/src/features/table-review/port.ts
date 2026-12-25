/** A review run: the server produces the cells; locally the engine does. */
import type {
  Document,
  ReviewCell,
  ReviewColumn,
  TableReview,
} from "../../contracts";
import { apiBase } from "../overview/config";
import { httpClient } from "../overview/http-repository";
import { find } from "../overview/store";
import { cellKey } from "./model";
import { answer, startRun, stopRun } from "./run";

type CellRef = { docId: string; columnId: string };
export type RunStatus = { state: TableReview["state"] };
export type TrialCell = Pick<ReviewCell, "docId" | "columnId" | "run">;
/** `Probar con 3`: a run limited to three documents, before a review exists. */
const trialRows = 3;
export type RunPort = {
  /** Answers come back; nothing is stored. */
  trial(documentIds: string[], columns: ReviewColumn[]): Promise<TrialCell[]>;
  /** Cells arrive on the review record while the run goes on. */
  start(reviewId: string, cells: CellRef[]): Promise<RunStatus>;
  status(reviewId: string): Promise<RunStatus>;
  cancel(reviewId: string): Promise<void>;
};

export function localRuns(
  document = (id: string) => find(id) as Document | undefined,
): RunPort {
  const status = async (id: string): Promise<RunStatus> => {
    const review = find(id);
    return {
      state: (review?.kind === "review" && review.table?.state) || "draft",
    };
  };
  return {
    async trial(documentIds, columns) {
      return documentIds.slice(0, trialRows).flatMap((docId) =>
        columns.map((c) => {
          const cell = {
            docId,
            columnId: c.id,
            revision: c.revision,
            run: { state: "running" as const },
            human: { state: "unverified" as const },
            history: [],
          };
          const { run } = answer(document(docId), c, cell).cell;
          return { docId, columnId: c.id, run };
        }),
      );
    },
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
  const states = ["not_run", "running", "answered", "not_found", "failed"];
  return {
    async trial(documentIds, columns) {
      const body = await readAs<{ cells: TrialCell[] }>(
        await send("POST", "reviews/sample-run", {
          documentIds: documentIds.slice(0, trialRows),
          columns,
        }),
        (b) =>
          Array.isArray(b.cells) &&
          b.cells.every((c) => states.includes(c.run?.state)),
      );
      return body.cells;
    },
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

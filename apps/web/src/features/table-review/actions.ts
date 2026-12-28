import { errorMessage } from "@/shared/use-load";
import { decide, toast } from "../overview/store";
import { runPort } from "./port";

/** Runs after the review itself is stored; a refusal is said as it came. */
export const startReview = (
  id: string,
  cells: { docId: string; columnId: string }[],
) =>
  decide("run:" + id, () => runPort.start(id, cells)).catch((error) =>
    toast(errorMessage(error)),
  );
export const stopReview = (id: string) =>
  decide("stop:" + id, () => runPort.cancel(id)).catch((error) =>
    toast(errorMessage(error)),
  );

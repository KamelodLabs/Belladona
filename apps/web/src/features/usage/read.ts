/** The usage record as the local adapter holds it, on the current week. */
import { usageCanon } from "./fixtures";
import { currentWeek, parseUsage, type UsageData } from "./model";

/** Nothing when the stored record is not valid: then nothing can be bought. */
export function readUsage(
  stored: string | undefined,
  now = Date.now(),
): UsageData | undefined {
  const data = stored === undefined ? usageCanon() : parseUsage(stored);
  return data && currentWeek(data, now);
}

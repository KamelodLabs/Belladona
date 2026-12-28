/** The stored usage record, on the current week. */
import type { Entity } from "../../contracts";
import { currentWeek, parseUsage, type UsageData } from "./model";

/** Nothing when there is no valid record: then nothing can be bought. */
export function readUsage(
  items: Entity[],
  now = Date.now(),
): UsageData | undefined {
  const record = items.find((d) => d.id === "usage" && d.kind === "usage");
  const data = record?.kind === "usage" ? parseUsage(record.data) : undefined;
  return data && currentWeek(data, now);
}

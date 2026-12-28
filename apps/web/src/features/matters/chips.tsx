import type { Chat, Review } from "../../contracts";
import { StatusChip, type Status } from "@/shared/ui";
import { workCounts } from "./model";

const words: [keyof ReturnType<typeof workCounts>, Status, string, string][] = [
  ["problem", "issue", "problema", "problemas"],
  ["verified", "verified", "verificada", "verificadas"],
  ["review", "review", "por revisar", "por revisar"],
  ["unverified", "unverified", "sin verificar", "sin verificar"],
];

/** The verification counters of a piece of work. */
export function Chips({
  work,
  worst,
}: {
  work: Chat | Review;
  /** A short row names a problem alone. */
  worst?: boolean;
}) {
  const all = workCounts(work);
  const counts: typeof all =
    worst && all.problem ? { problem: all.problem } : all;
  return (
    <span className="mx-chips">
      {words.map(([key, status, one, many]) =>
        counts[key] ? (
          <StatusChip
            key={key}
            status={status}
            label={`${counts[key]} ${counts[key] === 1 ? one : many}`}
          />
        ) : null,
      )}
    </span>
  );
}

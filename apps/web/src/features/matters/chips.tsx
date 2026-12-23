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
export function Chips({ work }: { work: Chat | Review }) {
  const counts = workCounts(work);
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

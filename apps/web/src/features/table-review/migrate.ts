// Reviews saved as strings become tables. Nothing migrated counts as verified:
// the old cells carry no citation.
import type { Review } from "../../contracts";

export function migrateReview(review: Review): Review {
  const { ids, columns, cells } = review;
  if (review.table || !ids?.length || !columns?.length) return review;
  return {
    ...review,
    table: {
      documentIds: ids,
      columns: columns.map((rule, i) => ({
        id: "c" + (i + 1),
        name: rule.split(" · ")[0]!,
        instruction: rule,
        type: "text",
        revision: 1,
      })),
      cells: ids.flatMap((docId) =>
        columns.map((rule, i) => {
          const text = cells?.[docId + ":" + i];
          return {
            docId,
            columnId: "c" + (i + 1),
            revision: 1,
            run:
              text === undefined
                ? ({ state: "not_run" } as const)
                : text === "Sin evidencia"
                  ? ({
                      state: "not_found",
                      terms: [rule.split(" · ")[0]!],
                      pagesRead: 1,
                      pagesTotal: 1,
                    } as const)
                  : ({
                      state: "answered",
                      answer: { type: "text", value: text },
                      text,
                      citationIds: [],
                    } as const),
            human: { state: "unverified" } as const,
            history: [],
          };
        }),
      ),
      citations: [],
      state: "finished",
    },
  };
}

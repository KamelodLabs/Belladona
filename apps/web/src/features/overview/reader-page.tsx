/** `/read/:docId`: the reader over the stored answers. */
import { mayWrite } from "./model";
import { useState } from "react";
import type { Message, StoredCitation } from "../../contracts";
import { located, ReaderPage } from "../documents";
import {
  accepts,
  memberId,
  memberName,
  review,
  reviewEvent,
  SourceReader,
  type PanelSource,
  type Reviewer,
} from "../verification";
import { NotFound } from "./not-found";
import { useMedia } from "./media";
import { DocumentReader } from "./reader";
import { askText, copy, go, save, toast, useApp } from "./store";
import { Header } from "./ui";

const now = () => Date.now();

export function ReaderScreen() {
  const { db, p, id, list, query } = useApp();
  const phone = useMedia("(max-width: 768px)");
  const [stepped, step] = useState<number>();
  const doc = db.items.find((d) => d.id === id);
  if (doc?.kind !== "doc" || (p.guest && (doc.matter !== p.guest || doc.trash)))
    return <NotFound />;
  // Citations live in the firm's conversations, which a guest never reads.
  const wanted = p.guest ? null : query.get("cite");
  const chat = wanted
    ? list("chat").find((c) =>
        c.messages?.some((m) => m.citations?.some((x) => x.id === wanted)),
      )
    : undefined;
  const message = chat?.messages?.find((m) =>
    m.citations?.some((x) => x.id === wanted),
  );
  const citations = (message?.citations ?? []).filter(
    (c) => c.source.type === "document" && c.source.docId === doc.id,
  );
  const first = citations.findIndex((c) => c.id === wanted);
  const index = first < 0 ? undefined : (stepped ?? first);
  const members = list("member");
  const self = { name: p.name, email: p.email };
  const store = (citation: StoredCitation, human: StoredCitation["human"]) => {
    if (!chat || !message || !accepts(citation, human, located(doc, citation)))
      return;
    const swap = (m: Message) =>
      m === message
        ? {
            ...m,
            citations: m.citations?.map((c) =>
              c.id === citation.id ? { ...c, human } : c,
            ),
          }
        : m;
    void save(
      { ...chat, messages: chat.messages?.map(swap) },
      reviewEvent(citation, human),
      true,
    );
  };
  const reviewer: Reviewer = {
    by: memberId(self, members),
    name: (by) => memberName(by, self, members),
    // Reading only for a guest and a reader. The server sets `by` and `at`.
    onReview: mayWrite(p)
      ? (c, human) => store(c as StoredCitation, human)
      : undefined,
  };
  const back = () => go(chat ? "/assistant/" + chat.id : "/library");
  const report = async (citation: StoredCitation) => {
    const note = (await askText("¿Cuál es el problema de esta cita?")).trim();
    if (!note) return;
    const human = review(
      citation,
      "problem",
      { type: "member", id: reviewer.by },
      now(),
      note,
      located(doc, citation),
    );
    if (human) store(citation, human);
  };

  if (phone && index !== undefined) {
    const sources: PanelSource[] = citations.map((c) => {
      const page = c.source.type === "document" ? c.source.page : undefined;
      const sheet = doc.sheets?.find((s) => s.page === page);
      return {
        docId: doc.id,
        name: doc.title ?? doc.name,
        text: sheet?.blocks.map((b) => b.text).join("\n") ?? "",
        quote: c.quote ?? "",
        found: located(doc, c),
        label: 1,
        pages: doc.pageCount,
        citation: c,
      };
    });
    return (
      <SourceReader
        sources={sources}
        index={index}
        go={step}
        close={back}
        openDocument={(d) => go("/library?doc=" + d)}
        notify={toast}
        reviewer={reviewer}
      />
    );
  }
  // An uploaded file with no pages from the server is read as the original.
  if (
    (doc.file || doc.json) &&
    !doc.sheets &&
    index === undefined &&
    !doc.trash
  )
    return (
      <>
        <Header title={doc.name} />
        <div className="dc-original">
          <DocumentReader
            doc={doc}
            caption={[
              doc.status,
              list("case").find((m) => m.id === doc.matter)?.folio,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        </div>
      </>
    );
  return (
    <>
      <Header title="Documentos" />
      <ReaderPage
        key={doc.id + (index ?? "")}
        doc={doc}
        citations={citations}
        index={index}
        page={Number(query.get("page")) || undefined}
        passage={query.get("quote") ?? undefined}
        reviewer={reviewer}
        on={{
          back,
          go: step,
          copy,
          report: (c) => void report(c),
          searchAll: (quote) =>
            go(
              "/library?q=" +
                encodeURIComponent(quote.split(" ").slice(0, 4).join(" ")),
            ),
        }}
      />
    </>
  );
}

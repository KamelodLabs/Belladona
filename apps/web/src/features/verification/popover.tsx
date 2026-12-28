import type { Citation } from "../../contracts";
import { Button, Tag } from "@/shared/ui";
import { MachineChecks } from "./checks";
import { HumanChip, VerifyButton, type Reviewer } from "./human";
import { contextOf, fileTag, place } from "./labels";

/** The content of the popover of one citation. */
export function SourcePopover({
  citation,
  name,
  text,
  version,
  total,
  reviewer,
  onOpen,
  checks = true,
  found,
}: {
  citation: Citation;
  name: string;
  text?: string;
  version: number;
  total: number;
  reviewer?: Reviewer;
  onOpen: () => void;
  checks?: boolean;
  /** False when the quote is not in the cited text. */
  found?: boolean;
}) {
  const authority = citation.source.type === "authority";
  const context = contextOf(citation, text);
  return (
    <>
      <div className="sourceHead">
        <Tag>{fileTag(citation, name)}</Tag>
        <div>
          <strong>{name}</strong>
          <small>{place(citation, version)}</small>
        </div>
      </div>
      <div className="sourceQuote">
        {context && <small>{context}</small>}
        {citation.quote ? (
          <q lang={citation.language}>{citation.quote}</q>
        ) : (
          <p>El texto de esta fuente se eliminó.</p>
        )}
        {citation.translation && (
          <p lang={citation.translation.language}>
            <small>Traducción</small>
            {citation.translation.text}
          </p>
        )}
      </div>
      {checks && (
        <>
          <MachineChecks checks={citation.checks} authority={authority} />
          <div className="sourceReview">
            <span>Tu revisión</span>
            <HumanChip found={found} citation={citation} reviewer={reviewer} />
            <VerifyButton
              found={found}
              citation={citation}
              reviewer={reviewer}
            />
          </div>
        </>
      )}
      <div className="sourceFoot">
        <span>
          Cita {citation.number} de {total}
        </span>
        <Button size="compact" onClick={onOpen}>
          {authority ? "Abrir fuente" : "Ver en documento"}
        </Button>
      </div>
    </>
  );
}

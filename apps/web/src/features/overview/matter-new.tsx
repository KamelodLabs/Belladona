import { useMemo } from "react";
import type { Matter } from "../../contracts";
import { firmOf } from "../firm/data";
import { offeredArea } from "../firm/model";
import {
  forums,
  NewMatterForm,
  stagesOf,
  type NewMatterValues,
} from "../matters";
import { importFiles } from "./files";
import { useMedia } from "./media";
import { row } from "./model";
import { go, saveTogether, useApp } from "./store";
import { Modal } from "./ui";

/** `2026-0182` after `2026-0181`, the highest number given this year. */
export function nextNumber(matters: Pick<Matter, "folio">[], year: number) {
  const used = matters.map((m) =>
    Number(new RegExp(`^${year}-(\\d+)$`).exec(m.folio ?? "")?.[1] ?? 0),
  );
  return `${year}-${String(Math.max(0, ...used) + 1).padStart(4, "0")}`;
}

export function NewMatter({
  client,
  close,
}: {
  /** Client chosen on the way in. */
  client?: string;
  close: () => void;
}) {
  const { db, list, p } = useApp();
  const firm = firmOf(db.items, p);
  const phone = useMedia("(max-width: 768px)");
  // Archived matters count for conflicts and numbers too.
  const matters = db.items.filter(
    (d) => d.kind === "case" && !d.trash,
  ) as Matter[];
  const members = useMemo(
    () => [...new Set([p.name, ...list("member").map((m) => m.name)])],
    [p.name, list],
  );

  function create(v: NewMatterValues) {
    const changes = [];
    let clientId = v.client;
    if (v.clientName?.trim()) {
      const record = row("client", v.clientName.trim());
      changes.push({ item: record, event: "Cliente creado" });
      clientId = record.id;
    }
    const forum = forums[v.forum]!;
    const matter = row("case", v.name.trim(), {
      client: clientId,
      folio: v.folio.trim(),
      tag: offeredArea(firm, v.area) ?? v.area,
      typeId: v.typeId,
      status: stagesOf(v.typeId)[0],
      place: forum.place,
      governingLaw: forum.law,
      venue: forum.venue,
      language: v.language,
      currency: v.currency,
      counterparty: v.counterparty.trim(),
      related: v.related.trim() || undefined,
      representedParty: v.representedParty,
      owner: v.owner,
      access: v.access,
      memory: true,
      opened: new Date().toISOString().slice(0, 10),
      conflict: v.conflict,
    });
    changes.push({ item: matter, event: "Expediente creado" });
    const waiver = v.conflict.waiver;
    changes.push({
      item: row("event", "Verificación de conflictos", {
        matter: matter.id,
        parent: matter.id,
        owner: p.name,
        verb: waiver
          ? "dispensó un posible conflicto en"
          : "verificó conflictos de",
        object: matter.name,
        text: waiver
          ? "Motivo: " + waiver.reason
          : v.conflict.searched.join(" · "),
      }),
      event: "",
    });
    if (!saveTogether(changes, true)) return;
    close();
    go("/cases/" + matter.id);
    if (v.files.length) void importFiles(v.files, matter.id);
  }

  return (
    <Modal title="Nuevo expediente" exit={close}>
      <NewMatterForm
        matters={matters}
        clients={list("client")}
        members={members}
        me={p.name}
        number={nextNumber(matters, new Date().getFullYear())}
        phone={phone}
        areaName={(area) => offeredArea(firm, area)}
        firmAreas={firm.areas.filter((a) => offeredArea(firm, a) === a)}
        initial={client ? { client } : undefined}
        onCancel={close}
        onSubmit={create}
      />
    </Modal>
  );
}

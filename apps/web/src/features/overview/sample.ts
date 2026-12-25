/**
 * The workspace the local adapter starts with: the sample firm of the design,
 * composed from each area's own fixture. All of it is example data.
 */
import type { Entity } from "../../contracts";
import { usageCanon } from "../usage/fixtures";
import { agendaSeedPrefs, withAgenda } from "../agenda/seed";
import { withAnswers } from "../agent/answers";
import { answered, citedDocuments, conversations } from "../agent/fixtures";
import { library } from "../documents/fixtures";
import { bilingual, editorSample } from "../editor/fixtures";
import { firmCanon } from "../firm/fixtures";
import { canon, prefs, requestDraft } from "../matters/fixtures";
import { arbitrationRequest } from "../portal/fixtures";
import {
  asEntities,
  laborReview,
  leaseReview,
  portfolioDocs,
} from "../table-review/fixtures";
import { row, seed, type DB } from "./model";
import { withRecords } from "./seed-records";

/** The browser tests written on the older, small workspace ask for it. */
const smallWorkspace = () =>
  typeof document !== "undefined" &&
  document.cookie.includes("galeeuz-sample=small");

/** The people of the firm. The ids are the ones the usage record counts by. */
const members = () =>
  (
    [
      ["ms", "Mariana Solís", "msolis", "Propietario"],
      ["di", "Diego Ibarra", "dibarra", "Editor"],
      ["fr", "Fernanda Rueda", "frueda", "Editor"],
      ["lc", "Luis Carranza", "lcarranza", "Editor"],
    ] as const
  ).map(([id, name, user, tag]) =>
    row("member", name, { id, tag, email: user + "@ibarrasolis.mx" }),
  );

export function sample(): DB {
  const usage = row("usage", "Uso del despacho", {
    id: "usage",
    data: usageCanon(),
  });
  if (smallWorkspace()) {
    const small = seed();
    return withRecords({ ...small, items: [...small.items, usage] });
  }
  const reviews = asEntities(leaseReview(), laborReview());
  const replaced = new Set(reviews.map((i) => i.id));
  const listed = answered(library(canon()));
  const base = editorSample(listed);
  // Documents beyond the ones the Documentos frames list are older than them,
  // so the library opens on those.
  const known = new Set(listed.map((i) => i.id));
  const older = <T extends Entity>(d: T): T =>
    d.kind === "doc" && !known.has(d.id)
      ? { ...d, at: Date.parse("2026-11-30T09:00") }
      : d;
  return withRecords({
    items: withAnswers(
      withAgenda([
        older(bilingual()),
        row("firm", "Despacho", { id: "firm", data: firmCanon() }),
        usage,
        ...base.filter((i) => !replaced.has(i.id)).map(older),
        ...reviews.map(older),
        ...portfolioDocs().map(older),
        ...conversations(),
        ...citedDocuments(),
        ...members(),
        ...arbitrationRequest(),
      ]),
    ),
    prefs: {
      ...prefs,
      ...agendaSeedPrefs(prefs.inboxArchived, prefs.inbox),
      requestDraft,
    },
  });
}

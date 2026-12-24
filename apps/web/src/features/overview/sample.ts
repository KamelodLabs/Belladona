/**
 * The workspace the local adapter starts with: the sample firm of the design,
 * composed from each area's own fixture. All of it is example data.
 */
import { agendaPrefs } from "../agenda/fixtures";
import { conversations } from "../agent/fixtures";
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
  if (smallWorkspace()) return seed();
  const reviews = asEntities(leaseReview(), laborReview());
  const replaced = new Set(reviews.map((i) => i.id));
  const base = editorSample(library(canon()));
  // The matters own their tasks: the agenda only adds what hangs from no row.
  const { agendaFeed, forumRules, zone } = agendaPrefs;
  return {
    items: [
      bilingual(),
      row("firm", "Despacho", { id: "firm", data: firmCanon() }),
      ...base.filter((i) => !replaced.has(i.id)),
      ...reviews,
      ...portfolioDocs(),
      ...conversations(),
      ...members(),
      ...arbitrationRequest(),
    ],
    prefs: { ...prefs, agendaFeed, forumRules, zone, requestDraft },
  };
}

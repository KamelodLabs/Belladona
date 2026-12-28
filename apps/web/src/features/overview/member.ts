import { firmOf, sessionOf } from "../firm/data";
import type { DB } from "./model";

/** Member id of the person in front of the screen; "" when the demo has none. */
export const memberOf = ({ items, prefs }: DB) =>
  sessionOf(firmOf(items, prefs), prefs).memberId ?? "";

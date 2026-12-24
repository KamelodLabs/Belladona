/** The firm on screen, and the one way the screens change it. */
import type { FirmData } from "../../contracts";
import { row } from "../overview/model";
import { find, save, toast, useApp } from "../overview/store";
import { firmId, firmOf, sessionOf } from "./data";
import {
  actorOf,
  canBuy,
  canDraft,
  FirmError,
  isAdmin,
  isOwner,
  run,
  type Command,
} from "./model";

export function useFirm() {
  const { db, p } = useApp();
  const data = firmOf(db.items, p);
  const me = actorOf(data, sessionOf(data, p));
  /** Returns the new record, or nothing when the change was refused. */
  function act(command: Command): FirmData | undefined {
    if (!me) return void toast("Tu perfil es de solo lectura");
    try {
      // Read again: another change may have landed since this render.
      const stored = find(firmId);
      const now = stored?.kind === "firm" && stored.data ? stored.data : data;
      const next = run(now, me.id, command);
      const record =
        stored?.kind === "firm"
          ? stored
          : row("firm", "Despacho", { id: firmId });
      if (save({ ...record, data: next }, "", true) === undefined) return;
      return next;
    } catch (error) {
      if (!(error instanceof FirmError)) throw error;
      toast(error.message);
    }
  }
  const who = (id: string) => data.members.find((m) => m.id === id)?.name ?? "";
  return {
    data,
    me,
    p,
    act,
    who,
    // Controls only: `run` refuses the same things, and the server repeats it.
    admin: isAdmin(data, me),
    owner: isOwner(data, me),
    buyer: canBuy(data, me),
    drafter: canDraft(data, me),
    /** Guests and externals see their own profile and nothing of the firm. */
    outsider: !!p.guest || p.external === "Sí" || !!me?.external,
  };
}
export type Firm = ReturnType<typeof useFirm>;

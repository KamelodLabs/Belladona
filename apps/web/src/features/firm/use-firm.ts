/** The firm on screen, and the one way the screens change it. */
import { useState } from "react";
import { RepositoryError, type FirmData } from "../../contracts";
import { decide, toast, useApp } from "../overview/store";
import { firmOf, sessionOf } from "./data";
import {
  actorOf,
  canBuy,
  canDraft,
  isAdmin,
  isOwner,
  type Command,
} from "./model";
import { firmPort } from "./port";

export function useFirm() {
  const { db, p } = useApp();
  const data = firmOf(db.items, p);
  const me = actorOf(data, sessionOf(data, p));
  const [pending, count] = useState(0);
  /** Resolves with the new record, or nothing when the change was refused. */
  async function act(command: Command): Promise<FirmData | undefined> {
    if (!me) return void toast("Tu perfil es de solo lectura");
    count((n) => n + 1);
    try {
      return await decide("firm:" + JSON.stringify(command), () =>
        firmPort.run(command),
      );
    } catch (error) {
      if (!(error instanceof RepositoryError)) throw error;
      toast(error.message);
    } finally {
      count((n) => n - 1);
    }
  }
  const who = (id: string) => data.members.find((m) => m.id === id)?.name ?? "";
  return {
    data,
    me,
    p,
    act,
    /** A command sent from this screen has not been answered yet. */
    busy: pending > 0,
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

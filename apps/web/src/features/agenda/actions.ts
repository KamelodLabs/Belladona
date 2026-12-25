import type { AgendaData } from "../../contracts";
/** The only way the agenda writes. The server repeats every check. */
import type { Task } from "../../contracts";
import { keep, prefs, saveTogether, toast } from "../overview/store";
import type { Item } from "../overview/model";
import { canWrite, type Who } from "./model";

export type Ctx = { p: Who; get: (id?: string) => Item | undefined };

const matterOf = (ctx: Ctx, id?: string) => {
  const found = ctx.get(id);
  return found?.kind === "case" ? found : undefined;
};

const refuse = () => {
  toast("No puedes editar esta agenda.");
  return false;
};

export function write(ctx: Ctx, tasks: Task[], event: string, silent = false) {
  // Both the matter it is on now and the one it is moving to.
  const allowed = tasks.every(
    (t) =>
      canWrite(ctx.p, matterOf(ctx, t.matter)) &&
      canWrite(
        ctx.p,
        matterOf(ctx, (ctx.get(t.id) as Task | undefined)?.matter),
      ),
  );
  if (!allowed) return refuse();
  return !!saveTogether(
    tasks.map((item) => ({ item: item as Item, event })),
    silent,
  );
}

export function writePrefs(p: Who, values: Record<string, string>) {
  if (!canWrite(p)) return refuse();
  prefs(values);
  return true;
}

export function writeAgenda(p: Who, values: AgendaData) {
  if (!canWrite(p)) return refuse();
  keep("agenda", (data) => ({ ...data, ...values }));
  return true;
}

/**
 * The firms of this person. Matters, plan and limit never cross from one to
 * another: each keeps its own payload and switching reloads the app.
 */
import type { Membership } from "../../contracts";
import { dataKey, type DB } from "./model";
import { sample } from "./sample";

const list = "galeeuz-workspaces";
const current = "galeeuz-workspace";

// The local side of the access port: it only has the memberships
// a fixture stores here. The first firm keeps the unsuffixed key.
export function memberships(local: Storage = localStorage): Membership[] {
  return JSON.parse(local.getItem(list) || "[]");
}

export const currentWorkspace = (session: Storage = sessionStorage) =>
  session.getItem(current) || "";

/** Where the current firm's data lives and what it starts with. */
export function workspaceData(
  session: Storage = sessionStorage,
  local: Storage = localStorage,
): { key: string; sample: () => DB } {
  const id = currentWorkspace(session);
  if (!id) return { key: dataKey, sample };
  const name = memberships(local).find((m) => m.id === id)?.name ?? id;
  return {
    key: dataKey + ":" + id,
    sample: () => ({ items: [], prefs: { ...sample().prefs, firm: name } }),
  };
}

/** Drafts, scopes and tabs of the firm left behind go with it. */
export function switchWorkspace(id: string, session: Storage = sessionStorage) {
  session.clear();
  session.setItem(current, id);
}

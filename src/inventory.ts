import { rpc } from "./accounts";
import { readLibrary } from "./storage";
import type { CollectionMode } from "./domain";
import type { inventoryPatch } from "./inventoryPatch";
import { parseSnapshot, parseRevision } from "./inventoryParse";
export function readLocalInventory(owner?: string) {
  return readLibrary(owner);
}
export async function fetchInventory(owner: string) {
  return parseSnapshot(
    owner,
    await rpc("inventory_snapshot", { p_owner: owner }),
  );
}
export async function commitInventory(
  owner: string,
  revision: number,
  changes: ReturnType<typeof inventoryPatch>,
  states: { edition: string; mode: CollectionMode; missing: string[] }[],
) {
  const params = { p_owner: owner, p_revision: revision, p_changes: changes };
  const data = states.length
    ? await rpc("commit_collection", { ...params, p_states: states })
    : await rpc("commit_inventory", params);
  return parseRevision(revision, data);
}

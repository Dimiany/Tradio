import { accounts, errorCode } from "./accounts";
import { readFollowed } from "./followed";

type Change = { add: string[]; remove: string[] };
async function request(
  owner: string,
  seed?: string[],
  change?: Change,
  expected?: number,
) {
  if (!accounts) throw Error("No account");
  const { data, error } = await accounts
    .rpc("album_follows", {
      p_owner: owner,
      p_seed: seed ?? null,
      ...(change && {
        p_expected: expected,
        p_add: change.add,
        p_remove: change.remove,
      }),
    })
    .abortSignal(
      typeof AbortSignal.timeout === "function"
        ? AbortSignal.timeout(15000)
        : new AbortController().signal,
    );
  if (error) throw error;
  if (
    !data ||
    data.owner !== owner ||
    !Number.isSafeInteger(data.revision) ||
    data.revision < 0
  )
    throw Error("Invalid shelf");
  if (data.revision === 0 && data.ids === null)
    return { ids: undefined, revision: 0 };
  if (
    !data.revision ||
    !Array.isArray(data.ids) ||
    !data.ids.every(
      (id: unknown) => typeof id === "string" && /^[a-z0-9-]{1,40}$/.test(id),
    )
  )
    throw Error("Invalid editions");
  // Newer clients can follow editions outside this build. Deltas preserve those.
  return {
    ids: readFollowed(data.ids) ?? [],
    revision: data.revision as number,
  };
}

export async function syncFollows(
  owner: string,
  seed?: string[],
  change?: Change,
) {
  let current = await request(owner, seed);
  if (!change) return current.ids;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ids = current.ids;
    if (!ids) throw Error("Shelf not initialized");
    if (
      change.add.every((id) => ids.includes(id)) &&
      change.remove.every((id) => !ids.includes(id))
    )
      return current.ids;
    try {
      return (await request(owner, undefined, change, current.revision)).ids;
    } catch (e) {
      if (errorCode(e) !== "PT409") throw e;
      current = await request(owner);
    }
  }
  throw Error("Concurrent shelf changes");
}

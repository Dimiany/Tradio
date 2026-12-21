import { readFollowed } from "./followed";
export function parseFollows(owner: string, data: unknown) {
  if (
    !data ||
    typeof data !== "object" ||
    !("owner" in data) ||
    !("revision" in data) ||
    typeof data.revision !== "number" ||
    !("ids" in data) ||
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
    revision: data.revision,
  };
}

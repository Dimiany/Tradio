import { decode, decodeModes, decodeMissing } from "./domain";
export function parseSnapshot(owner: string, value: unknown) {
  if (
    !value ||
    typeof value !== "object" ||
    !("owner" in value) ||
    value.owner !== owner ||
    !("revision" in value) ||
    typeof value.revision !== "number" ||
    !Number.isSafeInteger(value.revision) ||
    value.revision < 0 ||
    !("library" in value) ||
    !value.library
  )
    throw Error("Invalid inventory snapshot");
  const modes =
    "modes" in value ? decodeModes(JSON.stringify(value.modes)) : {};
  const missing =
    "missing" in value ? decodeMissing(JSON.stringify(value.missing)) : {};
  return {
    revision: value.revision,
    library: decode(JSON.stringify(value.library)),
    modes,
    missing,
  };
}
export function parseRevision(previous: number, data: unknown) {
  if (
    typeof data !== "number" ||
    !Number.isSafeInteger(data) ||
    data !== previous + 1
  )
    throw Error("Unconfirmed write");
  return data;
}

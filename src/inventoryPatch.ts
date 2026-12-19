import {
  albums,
  decode,
  decodeMissing,
  decodeModes,
  type Library,
} from "./domain";

export function inventoryPatch(before: Library, after: Library) {
  const result: { edition: string; code: string; quantity: number }[] = [];
  for (const { id, codes } of albums) {
    for (const code of codes) {
      const quantity = after[id]?.[code] ?? 0;
      if (quantity !== (before[id]?.[code] ?? 0))
        result.push({ edition: id, code, quantity });
    }
  }
  return result;
}
export function snapshot(owner: string, value: unknown) {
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
    "modes" in value && value.modes
      ? decodeModes(JSON.stringify(value.modes))
      : {};
  const missing =
    "missing" in value && value.missing
      ? decodeMissing(JSON.stringify(value.missing))
      : {};
  return {
    revision: value.revision,
    library: decode(JSON.stringify(value.library)),
    modes,
    missing,
  };
}

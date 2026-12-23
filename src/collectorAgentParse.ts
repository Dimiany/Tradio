import { displayCode, type Album } from "./domain";

type Choice = { id: string; el: string; en: string };
export type Entry = { code: string; printed: string; quantity: number };
export type Proposal = {
  result: "proposal";
  album: string;
  kind: "add" | "duplicates" | "missing";
  entries: Entry[];
  invalid: string[];
};
export type Lookup = {
  result: "lookup";
  album: string;
  entries: Entry[];
  invalid: string[];
};
export type AgentResult =
  | { result: "access" }
  | { result: "needsAlbum"; albums: Choice[]; question: string }
  | Proposal
  | Lookup
  | { result: "collectors"; album: string }
  | { result: "reply"; reply: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isChoice(value: unknown): value is Choice {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.en === "string" &&
    typeof value.el === "string"
  );
}
export function parseCollectorAgent(data: unknown, album?: Album): AgentResult {
  if (!isRecord(data) || data.version !== 9)
    throw Error("Invalid assistant response");
  if (data.result === "access") return { result: "access" };
  if (data.result === "reply" && typeof data.reply === "string")
    return { result: "reply", reply: data.reply };
  if (
    data.result === "needsAlbum" &&
    typeof data.question === "string" &&
    Array.isArray(data.albums) &&
    data.albums.every(isChoice)
  )
    return {
      result: "needsAlbum",
      albums: data.albums,
      question: data.question,
    };
  if (!album || data.album !== album.id)
    throw Error("Invalid assistant response");
  if (data.result === "collectors")
    return { result: "collectors", album: album.id };
  const kind =
    data.result === "lookup"
      ? "lookup"
      : data.result === "proposal" &&
          (data.kind === "add" ||
            data.kind === "duplicates" ||
            data.kind === "missing")
        ? data.kind
        : null;
  if (
    !kind ||
    !Array.isArray(data.entries) ||
    data.entries.length > 100 ||
    !Array.isArray(data.invalid) ||
    !data.invalid.every((code): code is string => typeof code === "string")
  )
    throw Error("Invalid assistant response");
  const seen = new Set<string>();
  const entries = data.entries.map((entry: unknown) => {
    if (
      !isRecord(entry) ||
      typeof entry.code !== "string" ||
      seen.has(entry.code) ||
      !album.sticker(entry.code) ||
      displayCode(album, entry.code) !== entry.printed ||
      typeof entry.quantity !== "number" ||
      !Number.isSafeInteger(entry.quantity) ||
      entry.quantity < 1 ||
      entry.quantity > 99 ||
      ((kind === "missing" || kind === "lookup") && entry.quantity !== 1)
    )
      throw Error("Invalid assistant entry");
    seen.add(entry.code);
    return {
      code: entry.code,
      printed: displayCode(album, entry.code),
      quantity: entry.quantity,
    };
  });
  const checked = { album: album.id, entries, invalid: data.invalid };
  return kind === "lookup"
    ? { result: "lookup", ...checked }
    : { result: "proposal", kind, ...checked };
}

import { displayCode, type Album } from "./domain";
import type { Tab } from "./Navigation";

export type Entry = { code: string; printed: string; quantity: number };
/** Checked codes, unknown ones and names the app still has to look up. */
export type Stickers = {
  album: string;
  entries: Entry[];
  invalid: string[];
  names: string[];
};
export type ProposalKind = "add" | "remove" | "duplicates" | "missing";
export type Proposal = Stickers & { result: "proposal"; kind: ProposalKind };
/** A whole album or team; the stickers are the ones to leave alone. */
export type Bulk = Stickers & {
  result: "bulk";
  action: "complete" | "clear" | "clear_spares";
  team: string;
};
export type Screen = Extract<
  Tab,
  | "home"
  | "albums"
  | "search"
  | "trades"
  | "chat"
  | "profile"
  | "settings"
  | "support"
>;
/** One thing the app does for the collector, from the model or a suggestion. */
export type Step =
  | Proposal
  | Bulk
  | { result: "undo" }
  | { result: "help" }
  | (Stickers & { result: "lookup" })
  | (Stickers & { result: "collectors" })
  | { result: "list"; status: "missing" | "spares"; team: string }
  | { result: "progress" }
  | { result: "trades" }
  | { result: "open"; screen: Screen }
  | { result: "album"; album: string };
export type AgentResult =
  | { result: "access" }
  | { result: "reply"; reply: string }
  | { result: "actions"; actions: Step[] };

const screens: Record<Screen, true> = {
  home: true,
  albums: true,
  search: true,
  trades: true,
  chat: true,
  profile: true,
  settings: true,
  support: true,
};
const isScreen = (value: unknown): value is Screen =>
  typeof value === "string" && Object.hasOwn(screens, value);
const invalidResponse = () => Error("Invalid assistant response");

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length <= 100 &&
  value.every((item) => typeof item === "string");

function parseStickers(
  data: Record<string, unknown>,
  album: Album,
  single: boolean,
): Stickers {
  if (
    !Array.isArray(data.entries) ||
    data.entries.length > 1000 ||
    !isTexts(data.invalid) ||
    !isTexts(data.names)
  )
    throw invalidResponse();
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
      (single && entry.quantity !== 1)
    )
      throw Error("Invalid assistant entry");
    seen.add(entry.code);
    return {
      code: entry.code,
      printed: displayCode(album, entry.code),
      quantity: entry.quantity,
    };
  });
  return {
    album: album.id,
    entries,
    invalid: data.invalid,
    names: data.names,
  };
}

function parseStep(data: unknown, album: Album): Step {
  if (!isRecord(data)) throw invalidResponse();
  switch (data.result) {
    case "progress":
    case "trades":
    case "undo":
    case "help":
      return { result: data.result };
    case "open":
      if (!isScreen(data.screen)) break;
      return { result: "open", screen: data.screen };
    case "album":
      if (typeof data.album !== "string") break;
      return { result: "album", album: data.album };
    case "list":
      if (
        (data.status !== "missing" && data.status !== "spares") ||
        typeof data.team !== "string"
      )
        break;
      return { result: "list", status: data.status, team: data.team };
    case "bulk":
      if (
        (data.action !== "complete" &&
          data.action !== "clear" &&
          data.action !== "clear_spares") ||
        typeof data.team !== "string"
      )
        break;
      return {
        result: "bulk",
        action: data.action,
        team: data.team,
        ...parseStickers(data, album, true),
      };
    case "lookup":
    case "collectors":
      return { result: data.result, ...parseStickers(data, album, true) };
    case "proposal":
      if (
        data.kind !== "add" &&
        data.kind !== "remove" &&
        data.kind !== "duplicates" &&
        data.kind !== "missing"
      )
        break;
      return {
        result: "proposal",
        kind: data.kind,
        ...parseStickers(data, album, data.kind === "missing"),
      };
  }
  throw invalidResponse();
}

export function parseCollectorAgent(data: unknown, album?: Album): AgentResult {
  if (!isRecord(data) || data.version !== 10) throw invalidResponse();
  if (data.result === "access") return { result: "access" };
  if (data.result === "reply" && typeof data.reply === "string")
    return { result: "reply", reply: data.reply };
  if (
    data.result !== "actions" ||
    !album ||
    data.album !== album.id ||
    !Array.isArray(data.actions) ||
    !data.actions.length ||
    data.actions.length > 5
  )
    throw invalidResponse();
  return {
    result: "actions",
    actions: data.actions.map((step) => parseStep(step, album)),
  };
}

// Runtime validation of trade and search responses, plus the pure rules the Trades
// screen needs. No network or React here, so unit tests can import it.
import {
  albums,
  needsCode,
  type Album,
  type CollectionMode,
  type Stock,
} from "./domain";

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const states = [
  "proposed",
  "accepted",
  "completed",
  "rejected",
  "withdrawn",
  "cancelled",
  "expired",
] as const;
export type TradeState = (typeof states)[number];
export type Band = 0 | 1 | 2 | 3;
export type Line = { code: string; units: number };
export type Trade = {
  id: string;
  album: Album;
  state: TradeState;
  version: number;
  expiresAt: string;
  acceptedAt: string | null;
  completedAt: string | null;
  completion: "confirmed" | "automatic" | "moderator" | null;
  role: "proposer" | "recipient";
  confirmed: { me: boolean; partner: boolean };
  cancelRequested: { me: boolean; partner: boolean };
  reported: boolean;
  rated: boolean;
  /** alias null: the partner deleted their account. */
  partner: {
    id: string;
    alias: string | null;
    avatar: string | null;
    verified: boolean;
  };
  give: Line[];
  receive: Line[];
};
export type Reputation = {
  rating: number | null;
  ratings: number;
  completed: number;
  cancelled: number;
  newCollector: boolean;
  verified: boolean;
};
export type SearchResult = {
  id: string;
  alias: string;
  avatar: string | null;
  area: string | null;
  band: Band | null;
  mutual: number;
  canReceive: number;
  canGive: number;
  receive: string[];
  give: string[];
  reputation: Reputation;
};
export type SearchPage = {
  page: number;
  hasMore: boolean;
  results: SearchResult[];
};
export type CollectorCard = {
  id: string;
  alias: string;
  avatar: string | null;
  area: string | null;
  band: Band | null;
  reputation: Reputation;
  duplicates: { code: string; available: number }[];
  missing: string[];
  mode?: CollectionMode;
};
export const reportReasons = [
  "no_show",
  "wrong_stickers",
  "damaged",
  "behaviour",
  "other",
] as const;
export type ReportReason = (typeof reportReasons)[number];
export const ratingTags = [
  "punctual",
  "friendly",
  "as_described",
  "fast",
  "late",
  "no_show",
  "rude",
] as const;
export type RatingTag = (typeof ratingTags)[number];
/** Server limits: 1–30 lines each way, 1–99 copies a line, rating within 30 days. */
export const maxLines = 30;
export const maxUnits = 99;
const ratingWindow = 30 * 24 * 3600 * 1000;

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid trade response");
  return value as Record<string, unknown>;
}
const count = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const time = (value: unknown): value is string =>
  typeof value === "string" && !Number.isNaN(Date.parse(value));
const optionalTime = (value: unknown) => value === null || time(value);
const pair = (value: unknown) => {
  const { me, partner } = object(value);
  if (typeof me !== "boolean" || typeof partner !== "boolean")
    throw Error("Invalid trade flags");
  return { me, partner };
};
const band = (value: unknown): Band | null => {
  if (value === null || value === undefined) return null;
  if (value === 0 || value === 1 || value === 2 || value === 3) return value;
  throw Error("Invalid band");
};
const text = (value: unknown) => {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw Error("Invalid text");
  return value;
};
const id = (value: unknown) => {
  if (typeof value !== "string" || !uuid.test(value)) throw Error("Invalid id");
  return value;
};
const alias = (value: unknown) => {
  if (typeof value !== "string" || !value) throw Error("Invalid alias");
  return value;
};

function albumOf(edition: unknown): Album {
  const album = albums.find((a) => a.id === edition);
  if (!album) throw Error("Unknown edition");
  return album;
}
function known(album: Album) {
  return new Set<string>(album.codes);
}
function codes(album: Album, value: unknown, max: number): string[] {
  const set = known(album);
  if (
    !Array.isArray(value) ||
    value.length > max ||
    !value.every((code) => typeof code === "string" && set.has(code)) ||
    new Set(value).size !== value.length
  )
    throw Error("Invalid codes");
  return value as string[];
}
function lines(album: Album, value: unknown): Line[] {
  const set = known(album);
  if (!Array.isArray(value) || value.length > maxLines)
    throw Error("Invalid trade lines");
  const result = value.map((entry) => {
    const { code, units } = object(entry);
    if (
      typeof code !== "string" ||
      !set.has(code) ||
      !count(units) ||
      units < 1 ||
      units > maxUnits
    )
      throw Error("Invalid trade line");
    return { code, units };
  });
  if (new Set(result.map((l) => l.code)).size !== result.length)
    throw Error("Duplicate trade line");
  return result;
}

export function parseReputation(value: unknown): Reputation {
  const { rating, ratings, completed, cancelled, newCollector, verified } =
    object(value);
  if (
    (rating !== null &&
      (typeof rating !== "number" || rating < 1 || rating > 5)) ||
    !count(ratings) ||
    !count(completed) ||
    !count(cancelled) ||
    typeof newCollector !== "boolean" ||
    typeof verified !== "boolean"
  )
    throw Error("Invalid reputation");
  return { rating, ratings, completed, cancelled, newCollector, verified };
}

export function parseTrade(value: unknown): Trade {
  const v = object(value);
  const album = albumOf(v.edition);
  const partner = object(v.partner);
  if (
    !states.includes(v.state as TradeState) ||
    !count(v.version) ||
    v.version < 1 ||
    !time(v.expiresAt) ||
    !optionalTime(v.acceptedAt) ||
    !optionalTime(v.completedAt) ||
    (v.completion !== null &&
      v.completion !== "confirmed" &&
      v.completion !== "automatic" &&
      v.completion !== "moderator") ||
    (v.role !== "proposer" && v.role !== "recipient") ||
    typeof v.reported !== "boolean" ||
    // Older servers do not send rated yet. The server still rejects a second rating.
    (v.rated !== undefined && typeof v.rated !== "boolean") ||
    (partner.alias !== null &&
      (typeof partner.alias !== "string" || !partner.alias)) ||
    (partner.avatar !== null && typeof partner.avatar !== "string") ||
    typeof partner.verified !== "boolean"
  )
    throw Error("Invalid trade");
  return {
    id: id(v.id),
    album,
    state: v.state as TradeState,
    version: v.version,
    expiresAt: v.expiresAt,
    acceptedAt: v.acceptedAt as string | null,
    completedAt: v.completedAt as string | null,
    completion: v.completion as Trade["completion"],
    role: v.role,
    confirmed: pair(v.confirmed),
    cancelRequested: pair(v.cancelRequested),
    reported: v.reported,
    rated: v.rated === true,
    partner: {
      id: id(partner.id),
      alias: partner.alias as string | null,
      avatar: partner.avatar as string | null,
      verified: partner.verified,
    },
    give: lines(album, v.give),
    receive: lines(album, v.receive),
  };
}

export function parseTrades(value: unknown): Trade[] {
  if (!Array.isArray(value) || value.length > 50)
    throw Error("Invalid trade list");
  return value.map(parseTrade);
}

export function parseSearch(album: Album, value: unknown): SearchPage {
  const { page, hasMore, results } = object(value);
  if (
    !count(page) ||
    typeof hasMore !== "boolean" ||
    !Array.isArray(results) ||
    results.length > 10
  )
    throw Error("Invalid search");
  return {
    page,
    hasMore,
    results: results.map((entry) => {
      const r = object(entry);
      if (!count(r.mutual) || !count(r.canReceive) || !count(r.canGive))
        throw Error("Invalid search result");
      return {
        id: id(r.id),
        alias: alias(r.alias),
        avatar: text(r.avatar),
        area: text(r.area),
        band: band(r.band),
        mutual: r.mutual,
        canReceive: r.canReceive,
        canGive: r.canGive,
        receive: codes(album, r.receive, 5),
        give: codes(album, r.give, 5),
        reputation: parseReputation(r.reputation),
      };
    }),
  };
}

export function parseCard(album: Album, value: unknown): CollectorCard {
  const c = object(value);
  const set = known(album);
  if (!Array.isArray(c.duplicates) || c.duplicates.length > set.size)
    throw Error("Invalid card");
  const duplicates = c.duplicates.map((entry) => {
    const { code, available } = object(entry);
    if (typeof code !== "string" || !set.has(code) || !count(available))
      throw Error("Invalid card");
    return { code, available };
  });
  return {
    id: id(c.id),
    alias: alias(c.alias),
    avatar: text(c.avatar),
    area: text(c.area),
    band: band(c.band),
    reputation: parseReputation(c.reputation),
    duplicates,
    missing: codes(album, c.missing, set.size),
    mode:
      c.mode === "duplicates" || c.mode === "missing" || c.mode === "full"
        ? c.mode
        : "full",
  };
}

/** Codes from a PT409 "No longer available" error, if the server listed them. */
export function unavailableCodes(error: unknown): string[] {
  const details = (error as { details?: unknown } | null)?.details;
  if (typeof details !== "string") return [];
  try {
    const list: unknown = JSON.parse(details);
    return Array.isArray(list)
      ? list.filter((c): c is string => typeof c === "string")
      : [];
  } catch {
    return [];
  }
}

export type TradeAction =
  | "accept"
  | "reject"
  | "withdraw"
  | "confirm"
  | "cancel"
  | "agreeCancel"
  | "report"
  | "rate";

/** What the viewer can do now. The server rechecks every rule. */
export function tradeActions(trade: Trade, now = Date.now()): TradeAction[] {
  const actions: TradeAction[] = [];
  const open = Date.parse(trade.expiresAt) > now;
  if (trade.state === "proposed" && open)
    actions.push(
      ...(trade.role === "recipient"
        ? (["accept", "reject"] as const)
        : (["withdraw"] as const)),
    );
  if (trade.state === "accepted") {
    if (!trade.confirmed.me) actions.push("confirm");
    if (!trade.cancelRequested.me)
      actions.push(trade.cancelRequested.partner ? "agreeCancel" : "cancel");
  }
  if (
    trade.state === "completed" &&
    !trade.rated &&
    trade.completedAt &&
    Date.parse(trade.completedAt) > now - ratingWindow
  )
    actions.push("rate");
  if (
    (trade.state === "accepted" || trade.state === "completed") &&
    !trade.reported
  )
    actions.push("report");
  return actions;
}

/** Proposed and accepted trades still need someone to act. */
export const isOpen = (trade: Trade) =>
  trade.state === "proposed" || trade.state === "accepted";

export type Offer = {
  /** My spares the collector is missing. max = my spare copies. */
  give: { code: string; max: number }[];
  /** Their spares I am missing. max = copies they can spare. */
  receive: { code: string; max: number }[];
};

/**
 * Candidate lines for a proposal, in album order. My reserved copies are not known
 * on the device, so the server may still reject a line with PT409.
 */
export function offer(
  album: Album,
  stock: Stock,
  card: CollectorCard,
  mode: CollectionMode = "full",
  missingCodes: readonly string[] = [],
): Offer {
  const theirs = new Map(card.duplicates.map((d) => [d.code, d.available]));
  const give: Offer["give"] = [];
  const receive: Offer["receive"] = [];
  for (const code of album.codes) {
    const mine = stock[code] ?? 0;
    if (
      mode !== "missing" &&
      mine > 1 &&
      needsCode(
        { stock: {}, mode: card.mode ?? "full", missing: card.missing },
        code,
      )
    )
      give.push({ code, max: Math.min(mine - 1, maxUnits) });
    const available = theirs.get(code) ?? 0;
    if (
      (card.mode ?? "full") !== "missing" &&
      available > 0 &&
      needsCode({ stock, mode, missing: missingCodes }, code)
    )
      receive.push({ code, max: Math.min(available, maxUnits) });
  }
  return { give, receive };
}

/** Chosen units as server lines, in album order, dropping zeros. */
export function chosenLines(
  album: Album,
  chosen: Readonly<Record<string, number>>,
): Line[] {
  return album.codes
    .filter((code) => (chosen[code] ?? 0) > 0)
    .map((code) => ({ code, units: chosen[code]! }));
}

export const units = (list: Line[]) => list.reduce((n, l) => n + l.units, 0);

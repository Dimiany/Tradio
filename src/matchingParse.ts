import type { Album } from "./domain";

export type Band = 0 | 1 | 2 | 3;
export type CollectorMatch = {
  id: string;
  alias: string;
  area: string | null;
  /** Null when either side has no area, or they are more than 30 km apart. */
  band: Band | null;
  /** What can be swapped one for one, or the only side that has something. */
  pairs: number;
  /** Everything each side can give. Lists carry only the first codes. */
  giveTotal: number;
  receiveTotal: number;
  give: string[];
  receive: string[];
};
export type MatchList = {
  /** The viewer saved an area, so distance can filter. */
  hasArea: boolean;
  matches: CollectorMatch[];
};

function isBand(value: unknown): value is Band {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid matching response");
  return value as Record<string, unknown>;
}

export function parseMatches(data: unknown, album: Album, match?: string) {
  const { hasArea, matches } = object(data);
  if (
    typeof hasArea !== "boolean" ||
    !Array.isArray(matches) ||
    matches.length > (match ? 1 : 20)
  )
    throw Error("Invalid matching response");
  const known = new Set<string>(album.codes);
  function codes(input: unknown): string[] {
    if (
      !Array.isArray(input) ||
      input.length > known.size ||
      !input.every((code) => typeof code === "string" && known.has(code)) ||
      new Set(input).size !== input.length
    )
      throw Error("Invalid matching codes");
    return input;
  }
  const result: MatchList = {
    hasArea,
    matches: matches.map((entry) => {
      const {
        id,
        alias,
        area,
        band,
        pairs,
        giveTotal,
        receiveTotal,
        give,
        receive,
      } = object(entry);
      if (
        typeof id !== "string" ||
        !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) ||
        (match && id !== match) ||
        typeof alias !== "string" ||
        (area !== null && typeof area !== "string") ||
        (band !== null && !isBand(band)) ||
        typeof pairs !== "number" ||
        !Number.isSafeInteger(pairs) ||
        pairs < 1 ||
        pairs > known.size
      )
        throw Error("Invalid match");
      const outgoing = codes(give);
      const incoming = codes(receive);
      const total = (value: unknown, listed: number) => {
        if (
          typeof value !== "number" ||
          !Number.isSafeInteger(value) ||
          value > known.size ||
          (match ? value !== listed : value < listed) ||
          value > 0 !== listed > 0
        )
          throw Error("Invalid match totals");
        return value;
      };
      // Simple modes can match one-way: pairs counts useful stickers in
      // whichever direction exists; preview lists are capped at three.
      const useful = outgoing.length + incoming.length;
      const expected =
        outgoing.length && incoming.length
          ? Math.min(outgoing.length, incoming.length)
          : useful;
      if (
        useful < 1 ||
        (match
          ? expected !== pairs
          : expected > Math.min(3, pairs) && useful > pairs)
      )
        throw Error("Invalid match counts");
      return {
        id,
        alias,
        area,
        band,
        pairs,
        giveTotal: total(giveTotal, outgoing.length),
        receiveTotal: total(receiveTotal, incoming.length),
        give: outgoing,
        receive: incoming,
      };
    }),
  };
  return result;
}

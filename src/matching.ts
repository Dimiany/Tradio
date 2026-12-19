import { accounts } from "./accounts";
import type { Album } from "./domain";

type Band = 0 | 1 | 2 | 3;
export type CollectorMatch = {
  id: string;
  alias: string;
  band: Band;
  pairs: number;
  give: string[];
  receive: string[];
};
export type MatchList = {
  canEnable: boolean;
  maxBand: Band | null;
  fresh: boolean;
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

export async function fetchMatches(
  owner: string,
  album: Album,
  match?: string,
) {
  const { data } = await matchRequest("collector_matches", {
    p_owner: owner,
    p_edition: album.id,
    p_match: match ?? null,
  });
  const { canEnable, maxBand, fresh, matches } = object(data);
  if (
    typeof canEnable !== "boolean" ||
    (maxBand !== null && !isBand(maxBand)) ||
    typeof fresh !== "boolean" ||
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
    canEnable,
    maxBand,
    fresh,
    matches: matches.map((entry) => {
      const { id, alias, band, pairs, give, receive } = object(entry);
      if (
        typeof id !== "string" ||
        !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) ||
        (match && id !== match) ||
        typeof alias !== "string" ||
        !isBand(band) ||
        typeof pairs !== "number" ||
        !Number.isSafeInteger(pairs) ||
        pairs < 1 ||
        pairs > known.size
      )
        throw Error("Invalid match");
      const outgoing = codes(give);
      const incoming = codes(receive);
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
      return { id, alias, band, pairs, give: outgoing, receive: incoming };
    }),
  };
  return result;
}

async function matchRequest(
  name: "collector_matches" | "save_match_settings" | "block_collector_match",
  params: Record<string, string | number | null>,
) {
  if (!accounts) throw Error("Missing configuration");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await accounts
      .rpc(name, params)
      .abortSignal(controller.signal);
    if (response.error) throw response.error;
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

export async function saveMatching(
  owner: string,
  album: Album,
  band: Band | null,
) {
  await matchRequest("save_match_settings", {
    p_owner: owner,
    p_edition: album.id,
    p_band: band,
  });
}

export async function blockMatch(owner: string, album: Album, match: string) {
  const { data } = await matchRequest("block_collector_match", {
    p_owner: owner,
    p_edition: album.id,
    p_match: match,
  });
  if (typeof data !== "boolean") throw Error("Invalid block response");
  return data;
}

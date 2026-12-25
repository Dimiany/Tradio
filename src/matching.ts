import { rpc } from "./accounts";
import type { Album } from "./domain";
import { parseMatches, type Band } from "./matchingParse";
export type { Band, CollectorMatch, MatchList } from "./matchingParse";
/** Suggested collectors, or one of them with every code when `match` is set. */
export async function fetchMatches(
  owner: string,
  album: Album,
  match?: string,
  band?: Band,
) {
  const data = await rpc("trade_suggestions", {
    p_owner: owner,
    p_edition: album.id,
    p_match: match ?? null,
    p_band: band ?? null,
  });
  return parseMatches(data, album, match);
}

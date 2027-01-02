import { rpc } from "./accounts";
import type { Album } from "./domain";
import { parseMatches } from "./matchingParse";
export type { Band, CollectorMatch, MatchList } from "./matchingParse";
/** Distance filter: the same area (0) or the same country (4). */
export type Reach = 0 | 4;
/** Suggested collectors, or one of them with every code when `match` is set. */
export async function fetchMatches(
  owner: string,
  album: Album,
  match?: string,
  reach?: Reach,
) {
  const data = await rpc("trade_suggestions", {
    p_owner: owner,
    p_edition: album.id,
    p_match: match ?? null,
    p_band: reach ?? null,
  });
  return parseMatches(data, album, match);
}

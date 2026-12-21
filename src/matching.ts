import { rpc } from "./accounts";
import type { Album } from "./domain";
import { parseMatches, parseBlock, type Band } from "./matchingParse";
export type { CollectorMatch, MatchList } from "./matchingParse";
export async function fetchMatches(
  owner: string,
  album: Album,
  match?: string,
) {
  const data = await rpc("collector_matches", {
    p_owner: owner,
    p_edition: album.id,
    p_match: match ?? null,
  });
  return parseMatches(data, album, match);
}
export async function saveMatching(
  owner: string,
  album: Album,
  band: Band | null,
) {
  await rpc("save_match_settings", {
    p_owner: owner,
    p_edition: album.id,
    p_band: band,
  });
}

export async function blockMatch(owner: string, album: Album, match: string) {
  const data = await rpc("block_collector_match", {
    p_owner: owner,
    p_edition: album.id,
    p_match: match,
  });
  return parseBlock(data);
}

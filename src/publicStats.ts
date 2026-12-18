import type { Album, Sticker } from "./catalogue";
import { foldSearch } from "./domain";

export type PublicSpare = { code: string; collectors: number; spares: number };

export function parseAlbumSpares(album: Album, value: unknown): PublicSpare[] {
  if (!Array.isArray(value) || value.length > 1000)
    throw Error("Invalid album statistics");
  const seen = new Set<string>();
  return value.map((row: unknown) => {
    if (!row || typeof row !== "object" || Array.isArray(row))
      throw Error("Invalid spare row");
    const { code, collectors, spares } = row as Record<string, unknown>;
    if (
      Object.keys(row).length !== 3 ||
      typeof code !== "string" ||
      !album.sticker(code) ||
      seen.has(code) ||
      typeof collectors !== "number" ||
      !Number.isSafeInteger(collectors) ||
      collectors < 3 ||
      typeof spares !== "number" ||
      !Number.isSafeInteger(spares) ||
      spares < collectors
    )
      throw Error("Invalid spare totals");
    seen.add(code);
    return { code, collectors, spares };
  });
}

export async function fetchAlbumSpares(album: Album) {
  const { accounts } = await import("./accounts");
  if (!accounts) throw Error("Accounts unavailable");
  const { data, error } = await accounts.rpc("album_spares", {
    p_album: album.id,
  });
  if (error) throw error;
  return parseAlbumSpares(album, data);
}

/**
 * Accent- and Greeklish-insensitive search over an album by number, name, team
 * or section. Returns at most `limit` stickers and how many more matched.
 */
export function searchAlbum(album: Album, query: string, limit: number) {
  const q = foldSearch(query.trim());
  if (!q) return { stickers: [] as Sticker[], hidden: 0 };
  const matched = album.stickers.filter((st) => {
    const section = album.sections.find((x) => x.key === st.section);
    return [
      st.code,
      st.name,
      st.team,
      section?.en ?? "",
      section?.el ?? "",
    ].some((v) => foldSearch(v).includes(q));
  });
  return {
    stickers: matched.slice(0, limit),
    hidden: Math.max(0, matched.length - limit),
  };
}

/** Picks the singular template for exactly one item, the plural otherwise. */
export function pluralText(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

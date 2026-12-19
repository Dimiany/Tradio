import { displayCode, type Album, type Sticker } from "./catalogue";
import { searchScorer, type Stock } from "./domain";
import { parseCodes } from "./preview";

export type SearchFilter = "all" | "missing" | "duplicates";
export type StickerState = "missing" | "owned" | "duplicate";

export const stickerState = (quantity: number): StickerState =>
  quantity <= 0 ? "missing" : quantity === 1 ? "owned" : "duplicate";

const inFilter = (filter: SearchFilter, quantity: number) =>
  filter === "all" || (filter === "missing" ? quantity <= 0 : quantity >= 2);

/**
 * True when the text reads as a list of codes from a pack rather than a
 * search: at least two sticker copies parse ("12 45", "ARG 1-5", "12x2").
 * A single code ("ARG 17") or a name ("Messi") stays a search, so the
 * sticker can be found and adjusted one at a time.
 */
export function isPackInput(album: Album, text: string) {
  if (!/\d/.test(text)) return false;
  return parseCodes(album, text).codes.length >= 2;
}

/**
 * Ranked search over one album, filtered by ownership. An empty query
 * matches every sticker in album order, so "Missing" and "Duplicates" can
 * be browsed without typing; the caller decides whether to show "All"
 * without a query. `counts` are per filter for the same query, so chip
 * numbers stay true while a filter is selected.
 */
export function findStickers(
  album: Album,
  stock: Stock,
  query: string,
  filter: SearchFilter,
  limit: number,
) {
  const scorer = searchScorer(query.trim());
  const matched: { st: Sticker; index: number; score: number }[] = [];
  album.stickers.forEach((st, index) => {
    if (!scorer) return matched.push({ st, index, score: 0 });
    const section = album.sections.find((x) => x.key === st.section);
    const score = scorer(
      [displayCode(album, st.code), st.code.replace(/\s/g, "")],
      [st.name, st.team, section?.en ?? "", section?.el ?? ""],
    );
    if (score !== null) matched.push({ st, index, score });
  });
  matched.sort((a, b) => a.score - b.score || a.index - b.index);
  const counts = { all: 0, missing: 0, duplicates: 0 };
  const rows: Sticker[] = [];
  for (const { st } of matched) {
    const quantity = stock[st.code] ?? 0;
    counts.all++;
    if (quantity <= 0) counts.missing++;
    if (quantity >= 2) counts.duplicates++;
    if (inFilter(filter, quantity)) rows.push(st);
  }
  return {
    rows: rows.slice(0, limit),
    total: rows.length,
    hidden: Math.max(0, rows.length - limit),
    counts,
  };
}

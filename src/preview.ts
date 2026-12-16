import type { Album, Stock } from "./domain";

export function packPreview(album: Album, stock: Stock, draft: string) {
  const input = draft
    .toUpperCase()
    .split(/[\s,;]+/)
    .filter(Boolean);
  const known = new Set<string>(album.codes);
  const invalid = [...new Set(input.filter((c) => !known.has(c)))];
  const fresh = new Set(input.filter((c) => known.has(c) && !stock[c])).size;
  return { input, invalid, fresh, duplicates: input.length - fresh };
}
